// The icons the site uses, from Aksel (`@navikt/aksel-icons`), the icon set
// Designsystemet uses and the prototype's icons come from. Import an icon here
// before using it, so only these end up in the build. Each is an Astro
// component that renders the SVG inline, in the text colour (`currentColor`),
// 1em in size unless styled otherwise.
// Find icons at https://aksel.nav.no/ikoner, by their English name.
import ArrowLeft from '@navikt/aksel-icons/svg/ArrowLeft.svg'
import Buildings3 from '@navikt/aksel-icons/svg/Buildings3.svg'
import ChevronDown from '@navikt/aksel-icons/svg/ChevronDown.svg'
import ChevronRight from '@navikt/aksel-icons/svg/ChevronRight.svg'
import Cog from '@navikt/aksel-icons/svg/Cog.svg'
import Compass from '@navikt/aksel-icons/svg/Compass.svg'
import FileText from '@navikt/aksel-icons/svg/FileText.svg'
import Leave from '@navikt/aksel-icons/svg/Leave.svg'
import MagnifyingGlass from '@navikt/aksel-icons/svg/MagnifyingGlass.svg'
import MenuHamburger from '@navikt/aksel-icons/svg/MenuHamburger.svg'
import Moon from '@navikt/aksel-icons/svg/Moon.svg'
import OpenBook from '@navikt/aksel-icons/svg/OpenBook.svg'
import PersonCross from '@navikt/aksel-icons/svg/PersonCross.svg'
import PersonFill from '@navikt/aksel-icons/svg/PersonFill.svg'
import PersonGroup from '@navikt/aksel-icons/svg/PersonGroup.svg'
import Wrench from '@navikt/aksel-icons/svg/Wrench.svg'
import XMark from '@navikt/aksel-icons/svg/XMark.svg'

export const icons = {
  ArrowLeft,
  Buildings3,
  ChevronDown,
  ChevronRight,
  Cog,
  Compass,
  FileText,
  Leave,
  MagnifyingGlass,
  MenuHamburger,
  Moon,
  OpenBook,
  PersonCross,
  PersonFill,
  PersonGroup,
  Wrench,
  XMark,
}

export type IconName = keyof typeof icons
