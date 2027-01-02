import {
  BankIcon, BarbellIcon, BusIcon, CarIcon, CatIcon, CigaretteIcon, CircleIcon, DeviceMobileIcon, DotsThreeOutlineIcon, DropIcon,
  GameControllerIcon, GasPumpIcon, HouseIcon, IslandIcon, KeyIcon, LightningIcon, MusicNotesIcon, PackageIcon, PiggyBankIcon, RepeatIcon,
  ShieldCheckIcon, ShoppingBagIcon, TelevisionIcon, WifiHighIcon, WineIcon,
  AirplaneIcon, ArrowsLeftRightIcon, BabyIcon, BackpackIcon, BasketballIcon, BathtubIcon, BedIcon, BookIcon, BriefcaseIcon,
  CalculatorIcon, CloudIcon, CoffeeIcon, CreditCardIcon, EyeglassesIcon, FilmStripIcon, FirstAidIcon, FlameIcon, FlowerIcon,
  FolderIcon, ForkKnifeIcon, GiftIcon, HamburgerIcon, HandCoinsIcon, HandHeartIcon, HeartbeatIcon, ImageIcon, LaptopIcon,
  LegoIcon, LetterCirclePIcon, MegaphoneIcon, MoneyIcon, PaintRollerIcon, PaperclipIcon, PencilIcon, PercentIcon, PhoneIcon,
  PillIcon, PuzzlePieceIcon, QuestionIcon, ReceiptIcon, RocketIcon, ScalesIcon, ScissorsIcon, ShoppingCartIcon, SparkleIcon,
  StethoscopeIcon, StorefrontIcon, StudentIcon, TShirtIcon, TagIcon, TicketIcon, ToothIcon, TrainIcon, TreeIcon, TrendUpIcon,
  UmbrellaIcon, UsersIcon, WalletIcon, WarningIcon, WrenchIcon,
} from '@phosphor-icons/react'

// Les icônes proposées pour les catégories (le nom est rangé en base, dans homy_categories.icone : ne pas renommer les clés).
export const ICONES = {
  'shopping-bag': ShoppingBagIcon, droplet: DropIcon, bolt: LightningIcon, wifi: WifiHighIcon, 'building-bank': BankIcon,
  cat: CatIcon, music: MusicNotesIcon, 'device-tv': TelevisionIcon, 'home-shield': ShieldCheckIcon, home: HouseIcon,
  package: PackageIcon, key: KeyIcon, 'pig-money': PiggyBankIcon, beach: IslandIcon, 'glass-full': WineIcon,
  dots: DotsThreeOutlineIcon, car: CarIcon, 'gas-station': GasPumpIcon, 'device-mobile': DeviceMobileIcon, bus: BusIcon,
  barbell: BarbellIcon, 'device-gamepad-2': GameControllerIcon, repeat: RepeatIcon, smoking: CigaretteIcon, circle: CircleIcon,
}

// En plus, pour les catégories et sous-catégories du suivi des comptes.
export const ICONES_SUIVI = {
  ...ICONES,
  'first-aid': FirstAidIcon, receipt: ReceiptIcon, image: ImageIcon, tree: TreeIcon, 'paint-roller': PaintRollerIcon,
  wrench: WrenchIcon, flame: FlameIcon, 'hand-coins': HandCoinsIcon, 'credit-card': CreditCardIcon, warning: WarningIcon,
  'shopping-cart': ShoppingCartIcon, 't-shirt': TShirtIcon, laptop: LaptopIcon, gift: GiftIcon, book: BookIcon,
  film: FilmStripIcon, basketball: BasketballIcon, 'fork-knife': ForkKnifeIcon, storefront: StorefrontIcon,
  hamburger: HamburgerIcon, coffee: CoffeeIcon, stethoscope: StethoscopeIcon, pill: PillIcon, tooth: ToothIcon,
  eyeglasses: EyeglassesIcon, heartbeat: HeartbeatIcon, 'letter-p': LetterCirclePIcon, ticket: TicketIcon, train: TrainIcon,
  airplane: AirplaneIcon, briefcase: BriefcaseIcon, paperclip: PaperclipIcon, cloud: CloudIcon, megaphone: MegaphoneIcon,
  calculator: CalculatorIcon, users: UsersIcon, rocket: RocketIcon, bed: BedIcon, puzzle: PuzzlePieceIcon, wallet: WalletIcon,
  money: MoneyIcon, pencil: PencilIcon, arrows: ArrowsLeftRightIcon, phone: PhoneIcon, folder: FolderIcon,
  question: QuestionIcon, umbrella: UmbrellaIcon, 'hand-heart': HandHeartIcon, flower: FlowerIcon, scissors: ScissorsIcon,
  sparkle: SparkleIcon, bathtub: BathtubIcon, scales: ScalesIcon, percent: PercentIcon, baby: BabyIcon, student: StudentIcon,
  backpack: BackpackIcon, lego: LegoIcon, 'trend-up': TrendUpIcon, tag: TagIcon,
}

// Icônes toujours pleines ; seules les ondes d'Internet restent en traits épais (pleines, on ne les reconnaît pas).
export function Icone({ nom, size = 16 }: { nom: string; size?: number }) {
  const I = ICONES_SUIVI[nom as keyof typeof ICONES_SUIVI] ?? CircleIcon
  return <I size={size} weight={nom === 'wifi' ? 'bold' : 'fill'} aria-hidden />
}
