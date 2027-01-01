import {
  BankIcon, BarbellIcon, BusIcon, CarIcon, CatIcon, CigaretteIcon, CircleIcon, DeviceMobileIcon, DotsThreeOutlineIcon, DropIcon,
  GameControllerIcon, GasPumpIcon, HouseIcon, IslandIcon, KeyIcon, LightningIcon, MusicNotesIcon, PackageIcon, PiggyBankIcon, RepeatIcon,
  ShieldCheckIcon, ShoppingBagIcon, TelevisionIcon, WifiHighIcon, WineIcon,
} from '@phosphor-icons/react'

// Les icônes proposées pour les catégories (le nom est rangé en base, dans homy_categories.icone : ne pas renommer les clés).
export const ICONES = {
  'shopping-bag': ShoppingBagIcon, droplet: DropIcon, bolt: LightningIcon, wifi: WifiHighIcon, 'building-bank': BankIcon,
  cat: CatIcon, music: MusicNotesIcon, 'device-tv': TelevisionIcon, 'home-shield': ShieldCheckIcon, home: HouseIcon,
  package: PackageIcon, key: KeyIcon, 'pig-money': PiggyBankIcon, beach: IslandIcon, 'glass-full': WineIcon,
  dots: DotsThreeOutlineIcon, car: CarIcon, 'gas-station': GasPumpIcon, 'device-mobile': DeviceMobileIcon, bus: BusIcon,
  barbell: BarbellIcon, 'device-gamepad-2': GameControllerIcon, repeat: RepeatIcon, smoking: CigaretteIcon, circle: CircleIcon,
}

// Icônes toujours pleines ; seules les ondes d'Internet restent en traits épais (pleines, on ne les reconnaît pas).
export function Icone({ nom, size = 16 }: { nom: string; size?: number }) {
  const I = ICONES[nom as keyof typeof ICONES] ?? CircleIcon
  return <I size={size} weight={nom === 'wifi' ? 'bold' : 'fill'} aria-hidden />
}

export const COULEURS = ['peche', 'menthe', 'glacier', 'lilas', 'rose', 'sable', 'citron', 'sauge'] as const
