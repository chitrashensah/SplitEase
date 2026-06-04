import { Link, useLocation } from 'react-router-dom';
import { Receipt, Home } from 'lucide-react';

export default function Layout({ children }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-green-600 text-lg">
            <Receipt size={22} />
            SplitEase
          </Link>
          <nav className="flex items-center gap-4 text-sm text-gray-600">
            <Link to="/" className="flex items-center gap-1 hover:text-green-600 transition-colors">
              <Home size={15} /> Groups
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6">
        {children}
      </main>
      <footer className="text-center text-xs text-gray-400 py-4 border-t border-gray-100">
        SplitEase — split expenses, stay friends
      </footer>
    </div>
  );
}
