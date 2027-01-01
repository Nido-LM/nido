package fr.nido.box;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Le seul écran : le code à scanner, et ce qu'il reste à faire. */
public final class Ecran extends Activity {
  static final String ADRESSE = "https://diay-ten.vercel.app/connect/#box=";
  private final Handler main = new Handler(Looper.getMainLooper());
  private final Runnable suivre = this::suivre;
  private Reglages reglages;
  private ImageView code;
  private TextView titre, etape, etat;
  private Button options, montrer;
  private boolean visible, sur;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    reglages = new Reglages(this);
    Veilleur.lancer(this);
    LinearLayout page = new LinearLayout(this);
    page.setGravity(Gravity.CENTER);
    page.setPadding(dp(48), dp(27), dp(48), dp(27));
    page.setBackgroundColor(0xff12131c);
    code = new ImageView(this);
    code.setPadding(dp(14), dp(14), dp(14), dp(14));
    GradientDrawable blanc = new GradientDrawable();
    blanc.setColor(Color.WHITE);
    blanc.setCornerRadius(dp(20));
    code.setBackground(blanc);
    page.addView(code, new LinearLayout.LayoutParams(dp(250), dp(250)));
    LinearLayout droite = new LinearLayout(this);
    droite.setOrientation(LinearLayout.VERTICAL);
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1);
    p.leftMargin = dp(40);
    page.addView(droite, p);
    titre = texte(droite, 30, Color.WHITE);
    etape = texte(droite, 19, 0xffd5d7e4);
    etat = texte(droite, 15, 0xff9a9db4);
    options = bouton(droite, "Ouvrir les réglages", v -> ouvrirOptions());
    montrer = bouton(droite, "", v -> {
      if (!reglages.relie()) return;
      if (!sur) { sur = true; suivre(); return; }
      sur = false;
      Veilleur.changerSecret(this);
      dessinerCode();
      suivre();
    });
    setContentView(page);
    dessinerCode();
  }

  private int dp(int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }

  private TextView texte(LinearLayout ou, int taille, int couleur) {
    TextView t = new TextView(this);
    t.setTextSize(taille);
    t.setTextColor(couleur);
    t.setPadding(0, 0, 0, dp(12));
    t.setLineSpacing(0, 1.15f);
    ou.addView(t);
    return t;
  }

  private Button bouton(LinearLayout ou, String mots, View.OnClickListener f) {
    Button b = new Button(this);
    b.setText(mots);
    b.setAllCaps(false);
    b.setOnClickListener(f);
    ou.addView(b, new LinearLayout.LayoutParams(-2, -2));
    return b;
  }

  private void dessinerCode() {
    boolean[][] q = Qr.dessiner(ADRESSE + reglages.secret());
    int n = Qr.COTE, k = 12;
    Bitmap b = Bitmap.createBitmap(n * k, n * k, Bitmap.Config.RGB_565);
    for (int y = 0; y < n * k; y++) for (int x = 0; x < n * k; x++) b.setPixel(x, y, q[y / k][x / k] ? Color.BLACK : Color.WHITE);
    code.setImageDrawable(new BitmapDrawable(getResources(), b));
  }

  private void ouvrirOptions() {
    boolean actives = Settings.Global.getInt(getContentResolver(), Settings.Global.DEVELOPMENT_SETTINGS_ENABLED, 0) == 1;
    for (String a : new String[] {actives ? Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS : Settings.ACTION_DEVICE_INFO_SETTINGS, Settings.ACTION_SETTINGS}) {
      try {
        startActivity(new Intent(a));
        return;
      } catch (ActivityNotFoundException | SecurityException e) { /* on essaie plus général */ }
    }
  }

  @Override protected void onResume() {
    super.onResume();
    Veilleur.ecranOuvert = visible = true;
    suivre();
  }

  @Override protected void onPause() {
    super.onPause();
    // La question d'Android passe par-dessus cet écran : elle ne compte pas comme un départ.
    if (Veilleur.touches != Veilleur.Touches.QUESTION) Veilleur.ecranOuvert = false;
    visible = sur = false;
    main.removeCallbacks(suivre);
  }

  private void suivre() {
    main.removeCallbacks(suivre);
    if (!visible) return;
    boolean relie = reglages.relie();
    Veilleur.Touches t = Veilleur.touches;
    boolean pret = t == Veilleur.Touches.PRET;
    code.setVisibility(pret && !relie ? View.VISIBLE : View.GONE);
    titre.setText(!pret ? "Autoriser les touches" : relie ? "Tout est prêt" : "Relier à Nido");
    if (t == Veilleur.Touches.QUESTION) etape.setText("Coche « Toujours autoriser », puis « OK » (ou « Autoriser »).");
    else if (t == Veilleur.Touches.A_AUTORISER) etape.setText("Android va te demander l’autorisation dans un instant.");
    else if (!pret) {
      etape.setText(Settings.Global.getInt(getContentResolver(), Settings.Global.DEVELOPMENT_SETTINGS_ENABLED, 0) == 1
          ? Settings.Global.getInt(getContentResolver(), Settings.Global.ADB_ENABLED, 0) == 1
          ? "Connexion en cours, quelques secondes… Si ça dure plus d’une minute, redémarre la box."
          : "Dans « Options pour les développeurs », active « Débogage USB », puis reviens ici."
          : "Dans « À propos », appuie 7 fois sur « Numéro de build », puis reviens ici.");
    } else etape.setText(relie ? "Tu peux quitter cet écran : la télécommande est dans Nido Remote." : "Scanne ce code avec l’appareil photo de ton téléphone.");
    etat.setText((Veilleur.enLigne ? "● Internet" : "○ Internet : connexion…") + "     " + (pret ? "● Touches" : "○ Touches"));
    options.setVisibility(t == Veilleur.Touches.ABSENT ? View.VISIBLE : View.GONE);
    montrer.setVisibility(relie ? View.VISIBLE : View.GONE);
    montrer.setText(sur ? "Confirmer : les téléphones déjà reliés ne marcheront plus" : "Changer le code");
    main.postDelayed(suivre, 700);
  }
}
