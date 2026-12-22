import { useMemo, useEffect } from 'react';
import { validateSignInFields, validateSignUpFields } from '../utils/validation';

export function useViewState(ctx) {
  const { calendarPopoverRef, loginEmail, loginPassword, selectedDate, setCalendarMonth, setIsCalendarOpen, setUploadStatus, signupBoId, signupClientCode, signupEmail, signupName, signupPassword, uploadStatus } = ctx;

  const loginValidationErrors = useMemo(
      () => validateSignInFields(loginEmail, loginPassword),
      [loginEmail, loginPassword]
    );

  const signupValidationErrors = useMemo(
      () =>
        validateSignUpFields({
          name: signupName,
          clientCode: signupClientCode,
          boId: signupBoId,
          email: signupEmail,
          password: signupPassword
        }),
      [signupName, signupClientCode, signupBoId, signupEmail, signupPassword]
    );

  useEffect(() => {
      if (!uploadStatus) return;
      const timer = setTimeout(() => {
        setUploadStatus(null);
      }, 3500);
      return () => clearTimeout(timer);
    }, [uploadStatus]);

  useEffect(() => {
      const handleOutside = (e) => {
        if (calendarPopoverRef.current && !calendarPopoverRef.current.contains(e.target)) {
          setIsCalendarOpen(false);
        }
      };
      document.addEventListener('mousedown', handleOutside);
      return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

  useEffect(() => {
      if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
        const [y, m] = selectedDate.split('-').map(Number);
        setCalendarMonth(new Date(y, m - 1, 1));
      }
    }, [selectedDate]);

  return { loginValidationErrors, signupValidationErrors };
}
