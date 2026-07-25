import { Routes, Route } from 'react-router-dom';
import Layout from './Layout';
import PlayerView from './pages/PlayerView';
import SkillsPage from './pages/SkillsPage';
import TagsPage from './pages/TagsPage';
import CommentsPage from './pages/CommentsPage';
import CharactersPage from './pages/CharactersPage';
import CharacterTracksPage from './pages/CharacterTracksPage';
import MashupsPage from './pages/MashupsPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<PlayerView />} />
        <Route path="/skills" element={<SkillsPage />} />
        <Route path="/skills/:skillId" element={<TagsPage />} />
        <Route path="/skills/:skillId/tags/:tagId" element={<CommentsPage />} />
        <Route path="/characters" element={<CharactersPage />} />
        <Route path="/characters/:characterId" element={<CharacterTracksPage />} />
        <Route path="/mashups" element={<MashupsPage />} />
      </Route>
    </Routes>
  );
}
