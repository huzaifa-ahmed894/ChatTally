import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { ChatPage } from './pages/ChatPage';
import {
  ExpensesPage,
  PromisesPage,
  ReviewInboxPage,
} from './pages/Placeholders';
import { UdhaarPage } from './pages/UdhaarPage';

const navItems = [
  { to: '/', label: 'Chat', end: true },
  { to: '/udhaar', label: 'Udhaar' },
  { to: '/promises', label: 'Promises' },
  { to: '/expenses', label: 'Expenses' },
  { to: '/review', label: 'Review Inbox' },
];

export function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <header className="app-header">
          <span className="app-brand">ChatTally</span>
          <nav className="app-nav" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive ? 'nav-link active' : 'nav-link'
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="app-main">
          <Routes>
            <Route path="/" element={<ChatPage />} />
            <Route path="/udhaar" element={<UdhaarPage />} />
            <Route path="/promises" element={<PromisesPage />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/review" element={<ReviewInboxPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
