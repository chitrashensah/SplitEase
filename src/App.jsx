import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Layout from './components/Layout';
import Home from './pages/Home';
import GroupDetail from './pages/GroupDetail';
import AdvancedSession from './pages/AdvancedSession';
import BasicSession from './pages/BasicSession';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/group/:groupId" element={<GroupDetail />} />
            <Route path="/group/:groupId/session/:sessionId/advanced" element={<AdvancedSession />} />
            <Route path="/group/:groupId/session/:sessionId/basic" element={<BasicSession />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}
