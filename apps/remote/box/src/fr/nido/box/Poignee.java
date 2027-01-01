package fr.nido.box;

import java.io.IOException;
import java.math.BigInteger;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Date;
import java.util.Hashtable;
import java.util.Vector;
import org.bouncycastle.asn1.ASN1EncodableVector;
import org.bouncycastle.asn1.ASN1Integer;
import org.bouncycastle.asn1.DERBitString;
import org.bouncycastle.asn1.DERSequence;
import org.bouncycastle.asn1.x500.X500Name;
import org.bouncycastle.asn1.x509.AlgorithmIdentifier;
import org.bouncycastle.asn1.x509.SubjectPublicKeyInfo;
import org.bouncycastle.asn1.x509.TBSCertificate;
import org.bouncycastle.asn1.x509.Time;
import org.bouncycastle.asn1.x509.V3TBSCertificateGenerator;
import org.bouncycastle.asn1.x9.X9ObjectIdentifiers;
import org.bouncycastle.crypto.AsymmetricCipherKeyPair;
import org.bouncycastle.crypto.digests.SHA256Digest;
import org.bouncycastle.crypto.generators.ECKeyPairGenerator;
import org.bouncycastle.crypto.params.ECKeyGenerationParameters;
import org.bouncycastle.crypto.params.ECNamedDomainParameters;
import org.bouncycastle.crypto.signers.DSADigestSigner;
import org.bouncycastle.crypto.signers.ECDSASigner;
import org.bouncycastle.crypto.util.SubjectPublicKeyInfoFactory;
import org.bouncycastle.tls.Certificate;
import org.bouncycastle.tls.CertificateRequest;
import org.bouncycastle.tls.CipherSuite;
import org.bouncycastle.tls.ClientCertificateType;
import org.bouncycastle.tls.DefaultTlsServer;
import org.bouncycastle.tls.ExporterLabel;
import org.bouncycastle.tls.HashAlgorithm;
import org.bouncycastle.tls.ProtocolVersion;
import org.bouncycastle.tls.SRTPProtectionProfile;
import org.bouncycastle.tls.SignatureAlgorithm;
import org.bouncycastle.tls.SignatureAndHashAlgorithm;
import org.bouncycastle.tls.AlertDescription;
import org.bouncycastle.tls.TlsCredentialedSigner;
import org.bouncycastle.tls.TlsFatalAlert;
import org.bouncycastle.tls.TlsSRTPUtils;
import org.bouncycastle.tls.TlsUtils;
import org.bouncycastle.tls.UseSRTPData;
import org.bouncycastle.tls.crypto.TlsCertificate;
import org.bouncycastle.tls.crypto.TlsCryptoParameters;
import org.bouncycastle.tls.crypto.impl.bc.BcDefaultTlsCredentialedSigner;
import org.bouncycastle.tls.crypto.impl.bc.BcTlsCrypto;

/**
 * La poignée de main DTLS d'un spectateur. Chacun présente un certificat jetable, et l'autre en connaît déjà l'empreinte par le
 * canal chiffré de la télécommande : personne d'autre sur le Wi-Fi ne peut prendre sa place ni lire la vidéo.
 */
final class Poignee extends DefaultTlsServer {
  /** Notre identité : neuve à chaque lancement de l'appli, jamais enregistrée. */
  static final class Identite {
    final BcTlsCrypto outils = new BcTlsCrypto(new SecureRandom());
    final AsymmetricCipherKeyPair cles;
    final byte[] certificat;

    Identite() throws IOException {
      try {
        ECKeyPairGenerator g = new ECKeyPairGenerator();
        g.init(new ECKeyGenerationParameters(new ECNamedDomainParameters(X9ObjectIdentifiers.prime256v1, org.bouncycastle.asn1.x9.ECNamedCurveTable.getByOID(X9ObjectIdentifiers.prime256v1)), new SecureRandom()));
        cles = g.generateKeyPair();
        AlgorithmIdentifier algo = new AlgorithmIdentifier(X9ObjectIdentifiers.ecdsa_with_SHA256);
        X500Name nom = new X500Name("CN=nido");
        SubjectPublicKeyInfo publique = SubjectPublicKeyInfoFactory.createSubjectPublicKeyInfo(cles.getPublic());
        V3TBSCertificateGenerator t = new V3TBSCertificateGenerator();
        t.setSerialNumber(new ASN1Integer(new BigInteger(63, new SecureRandom()).add(BigInteger.ONE)));
        t.setSignature(algo);
        t.setIssuer(nom);
        t.setSubject(nom);
        // Large : l'horloge d'une box qui vient de démarrer est parfois fausse. Seule l'empreinte compte.
        t.setStartDate(new Time(new Date(0)));
        t.setEndDate(new Time(new Date(4102444800000L)));
        t.setSubjectPublicKeyInfo(publique);
        TBSCertificate corps = t.generateTBSCertificate();
        DSADigestSigner s = new DSADigestSigner(new ECDSASigner(), new SHA256Digest());
        s.init(true, cles.getPrivate());
        byte[] d = corps.getEncoded("DER");
        s.update(d, 0, d.length);
        ASN1EncodableVector v = new ASN1EncodableVector();
        v.add(corps);
        v.add(algo);
        v.add(new DERBitString(s.generateSignature()));
        certificat = new DERSequence(v).getEncoded("DER");
      } catch (Exception e) {
        throw new IOException(e);
      }
    }

    String empreinte() throws IOException { return Poignee.empreinte(certificat); }
  }

  static String empreinte(byte[] certificat) throws IOException {
    try {
      StringBuilder s = new StringBuilder();
      for (byte b : MessageDigest.getInstance("SHA-256").digest(certificat)) s.append(s.length() > 0 ? ":" : "").append(String.format("%02X", b));
      return s.toString();
    } catch (java.security.GeneralSecurityException e) {
      throw new IOException(e);
    }
  }

  private final Identite moi;
  private final String attendue;
  private boolean reconnu;
  /** Clé client, clé serveur, sel client, sel serveur. */
  byte[] matiere;

  Poignee(Identite moi, String attendue) {
    super(moi.outils);
    this.moi = moi;
    this.attendue = attendue;
  }

  @Override protected ProtocolVersion[] getSupportedVersions() { return ProtocolVersion.DTLSv12.only(); }
  @Override protected int[] getSupportedCipherSuites() {
    return new int[] {CipherSuite.TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256, CipherSuite.TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384};
  }
  @Override public int getHandshakeTimeoutMillis() { return 20_000; }

  private static Vector<SignatureAndHashAlgorithm> signatures() {
    Vector<SignatureAndHashAlgorithm> v = new Vector<>();
    v.add(SignatureAndHashAlgorithm.getInstance(HashAlgorithm.sha256, SignatureAlgorithm.ecdsa));
    v.add(SignatureAndHashAlgorithm.getInstance(HashAlgorithm.sha256, SignatureAlgorithm.rsa));
    return v;
  }

  @Override protected TlsCredentialedSigner getECDSASignerCredentials() throws IOException {
    return new BcDefaultTlsCredentialedSigner(new TlsCryptoParameters(context), moi.outils, cles(),
        new Certificate(new TlsCertificate[] {moi.outils.createCertificate(moi.certificat)}),
        SignatureAndHashAlgorithm.getInstance(HashAlgorithm.sha256, SignatureAlgorithm.ecdsa));
  }
  private org.bouncycastle.crypto.params.AsymmetricKeyParameter cles() { return moi.cles.getPrivate(); }

  @Override public CertificateRequest getCertificateRequest() {
    return new CertificateRequest(new short[] {ClientCertificateType.ecdsa_sign, ClientCertificateType.rsa_sign}, signatures(), null);
  }

  @Override public void notifyClientCertificate(Certificate c) throws IOException {
    if (c == null || c.isEmpty() || !empreinte(c.getCertificateAt(0).getEncoded()).equalsIgnoreCase(attendue)) throw new TlsFatalAlert(AlertDescription.bad_certificate);
    reconnu = true;
  }

  @SuppressWarnings("rawtypes")
  @Override public void processClientExtensions(Hashtable e) throws IOException {
    super.processClientExtensions(e);
    UseSRTPData d = TlsSRTPUtils.getUseSRTPExtension(e);
    boolean ok = false;
    if (d != null) for (int p : d.getProtectionProfiles()) ok |= p == SRTPProtectionProfile.SRTP_AES128_CM_HMAC_SHA1_80;
    if (!ok) throw new TlsFatalAlert(AlertDescription.handshake_failure);
  }

  @SuppressWarnings({"rawtypes", "unchecked"})
  @Override public Hashtable getServerExtensions() throws IOException {
    Hashtable e = super.getServerExtensions();
    if (e == null) e = new Hashtable();
    TlsSRTPUtils.addUseSRTPExtension(e, new UseSRTPData(new int[] {SRTPProtectionProfile.SRTP_AES128_CM_HMAC_SHA1_80}, TlsUtils.EMPTY_BYTES));
    return e;
  }

  @Override public void notifyHandshakeComplete() throws IOException {
    super.notifyHandshakeComplete();
    if (!reconnu) throw new TlsFatalAlert(AlertDescription.certificate_required);
    matiere = context.exportKeyingMaterial(ExporterLabel.dtls_srtp, null, 60);
  }
}
