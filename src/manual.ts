import './styles/tokens.css';
import './styles/achievements.css';
import { renderAchievements } from './ui/achievements-view';

const list = document.querySelector<HTMLElement>('#achievements-list');
if (list) renderAchievements(list);
