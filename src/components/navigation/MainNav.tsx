import { NavLink } from 'react-router-dom';
import { ROUTES } from '@/app/routes';
import { isPlainClick, useSiteNavigation } from '@/hooks/useSiteNavigation';

/** Header navigation on content pages: back to the village, where Where to? reaches every building. */
export function MainNav() {
  const { goToVillage } = useSiteNavigation();

  return (
    <nav aria-label="Main">
      <NavLink
        to={ROUTES.home}
        end
        className="px-2.5 py-1.5 text-sm font-semibold text-parchment transition-colors hover:bg-grass motion-reduce:transition-none"
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          goToVillage();
        }}
      >
        Village
      </NavLink>
    </nav>
  );
}
