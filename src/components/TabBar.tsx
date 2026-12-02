import { NavLink } from 'react-router-dom';
import { IconArrow, IconBookmark, IconTarget } from './Icons';

export function TabBar() {
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : undefined);
  return (
    <nav className="tabbar" aria-label="Main">
      <NavLink to="/" end className={cls}><IconTarget />Nearby</NavLink>
      <NavLink to="/trips" className={cls}><IconArrow />Trips</NavLink>
      <NavLink to="/saved" className={cls}><IconBookmark />Saved</NavLink>
    </nav>
  );
}
