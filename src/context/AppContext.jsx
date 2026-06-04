import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { loadData, saveData, generateId } from '../utils/storage';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [data, setData] = useState(() => loadData());

  useEffect(() => {
    saveData(data);
  }, [data]);

  const mutate = useCallback((updater) => {
    setData(prev => {
      const next = updater(structuredClone(prev));
      return next;
    });
  }, []);

  // Groups
  const createGroup = (name, memberNames) => {
    const group = {
      id: generateId(),
      name,
      members: memberNames.map(n => ({ id: generateId(), name: n.trim() })),
      sessions: [],
      createdAt: new Date().toISOString(),
    };
    mutate(d => { d.groups.unshift(group); return d; });
    return group.id;
  };

  const deleteGroup = (groupId) => {
    mutate(d => { d.groups = d.groups.filter(g => g.id !== groupId); return d; });
  };

  const getGroup = (groupId) => data.groups.find(g => g.id === groupId);

  // Sessions
  const createSession = (groupId, name, mode, date) => {
    const session = {
      id: generateId(),
      name,
      mode,
      date: date || new Date().toISOString().split('T')[0],
      expenses: [],
      createdAt: new Date().toISOString(),
    };
    mutate(d => {
      const g = d.groups.find(g => g.id === groupId);
      if (g) g.sessions.unshift(session);
      return d;
    });
    return session.id;
  };

  const deleteSession = (groupId, sessionId) => {
    mutate(d => {
      const g = d.groups.find(g => g.id === groupId);
      if (g) g.sessions = g.sessions.filter(s => s.id !== sessionId);
      return d;
    });
  };

  const getSession = (groupId, sessionId) => {
    const g = data.groups.find(g => g.id === groupId);
    return g?.sessions.find(s => s.id === sessionId);
  };

  // Expenses
  const saveExpenses = (groupId, sessionId, expenses) => {
    mutate(d => {
      const g = d.groups.find(g => g.id === groupId);
      const s = g?.sessions.find(s => s.id === sessionId);
      if (s) s.expenses = expenses;
      return d;
    });
  };

  // Members
  const updateGroupMembers = (groupId, members) => {
    mutate(d => {
      const g = d.groups.find(g => g.id === groupId);
      if (g) g.members = members;
      return d;
    });
  };

  return (
    <AppContext.Provider value={{
      groups: data.groups,
      createGroup, deleteGroup, getGroup,
      createSession, deleteSession, getSession,
      saveExpenses,
      updateGroupMembers,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
