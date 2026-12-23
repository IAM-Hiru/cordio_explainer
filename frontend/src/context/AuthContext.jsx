import React, { createContext, useContext, useEffect, useState } from 'react';
import { cardioApi } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('cardioexplain_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [latestPrediction, setLatestPrediction] = useState(() => {
    const saved = sessionStorage.getItem('cardioexplain_latest_prediction');
    return saved ? JSON.parse(saved) : null;
  });
  const [healthInfo, setHealthInfo] = useState(null);

  useEffect(() => {
    cardioApi
      .getHealth()
      .then((data) => setHealthInfo(data))
      .catch(() => {});

    const token = localStorage.getItem('cardioexplain_token');
    if (token) {
      cardioApi
        .getMe()
        .then((res) => {
          if (res?.user) {
            localStorage.setItem('cardioexplain_user', JSON.stringify(res.user));
            setUser(res.user);
          }
        })
        .catch(() => {
          localStorage.removeItem('cardioexplain_token');
          localStorage.removeItem('cardioexplain_user');
          setUser(null);
        });
    }
  }, []);

  const setAuthSession = (authData) => {
    localStorage.setItem('cardioexplain_token', authData.access_token);
    localStorage.setItem('cardioexplain_user', JSON.stringify(authData.user));
    setUser(authData.user);
  };

  const logout = () => {
    localStorage.removeItem('cardioexplain_token');
    localStorage.removeItem('cardioexplain_user');
    sessionStorage.removeItem('cardioexplain_latest_prediction');
    setLatestPrediction(null);
    setUser(null);
  };

  const saveLatestPrediction = (prediction) => {
    setLatestPrediction(prediction);
    sessionStorage.setItem('cardioexplain_latest_prediction', JSON.stringify(prediction));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setAuthSession,
        logout,
        latestPrediction,
        setLatestPrediction: saveLatestPrediction,
        healthInfo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
