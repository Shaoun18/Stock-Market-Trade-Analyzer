// Sign-in and sign-up form validation

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateSignInFields(email, password) {
  const errors = {};
  const trimmedEmail = (email || '').trim();
  if (!trimmedEmail) {
    errors.email = 'ইমেইল অ্যাড্রেস দেওয়া আবশ্যক।';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'সঠিক ও বৈধ ইমেইল অ্যাড্রেস দিন (যেমন: name@domain.com)।';
  }

  if (!password) {
    errors.password = 'পাসওয়ার্ড দেওয়া আবশ্যক।';
  } else if (password.length < 8) {
    errors.password = 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের (8 characters) হতে হবে।';
  }
  return errors;
}

export function validateSignUpFields({ name, clientCode, boId, email, password }) {
  const errors = {};
  const trimmedName = (name || '').trim();
  const trimmedCode = (clientCode || '').trim();
  const trimmedBo = (boId || '').trim();
  const trimmedEmail = (email || '').trim();

  if (!trimmedName || trimmedName.length < 2) {
    errors.name = 'বিনিয়োগকারীর পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।';
  } else if (!/^[A-Za-z\u0980-\u09FF.\s-]+$/.test(trimmedName)) {
    errors.name = 'নামে শুধুমাত্র অক্ষর, ডট (.) এবং স্পেস ব্যবহার করুন।';
  }

  if (!trimmedCode || trimmedCode.length < 2) {
    errors.clientCode = 'সঠিক Investor / Client Code দিন।';
  }

  if (!trimmedBo) {
    errors.boId = '১৬ ডিজিটের BO ID দেওয়া আবশ্যক।';
  } else if (!/^\d{16}$/.test(trimmedBo)) {
    errors.boId = `BO ID অবশ্যই ১৬ ডিজিটের হতে হবে (বর্তমানে ${trimmedBo.length} ডিজিট দেওয়া হয়েছে)।`;
  }

  if (!trimmedEmail) {
    errors.email = 'ইমেইল অ্যাড্রেস দেওয়া আবশ্যক।';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'সঠিক ও আসল ইমেইল অ্যাড্রেস দিন (যেমন: investor@gmail.com)।';
  }

  if (!password) {
    errors.password = 'পাসওয়ার্ড দেওয়া আবশ্যক।';
  } else if (password.length < 8) {
    errors.password = `পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে (বর্তমানে ${password.length} অক্ষর)।`;
  }

  return errors;
}
