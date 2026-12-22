import { useState } from 'react';

export function useAuthState(ctx) {

  const [authMode, setAuthMode] = useState('signin');

  const [currentUser, setCurrentUser] = useState(null);

  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');

  const [loginPassword, setLoginPassword] = useState('');

  const [loginTouched, setLoginTouched] = useState({});

  const [authError, setAuthError] = useState('');

  const [signupName, setSignupName] = useState('');

  const [signupClientCode, setSignupClientCode] = useState('');

  const [signupBoId, setSignupBoId] = useState('');

  const [signupBrokerage, setSignupBrokerage] = useState('BRAC EPL Stock Brokerage Ltd.');

  const [signupEmail, setSignupEmail] = useState('');

  const [signupPassword, setSignupPassword] = useState('');

  const [signupTouched, setSignupTouched] = useState({});

  return { authMode, setAuthMode, currentUser, setCurrentUser, isAuthLoading, setIsAuthLoading, loginEmail, setLoginEmail, loginPassword, setLoginPassword, loginTouched, setLoginTouched, authError, setAuthError, signupName, setSignupName, signupClientCode, setSignupClientCode, signupBoId, setSignupBoId, signupBrokerage, setSignupBrokerage, signupEmail, setSignupEmail, signupPassword, setSignupPassword, signupTouched, setSignupTouched };
}
