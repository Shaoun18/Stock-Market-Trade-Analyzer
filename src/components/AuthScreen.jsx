import { TrendingUp, AlertCircle, Mail, Lock, User, Hash, Building2 } from 'lucide-react';
import { APP_MODE } from '../storage.js';

export default function AuthScreen({ ctx }) {
  const { handleDemoLogin, authError, authMode, handleSignIn, handleSignUp, isAuthLoading, loginEmail, loginPassword, loginTouched, loginValidationErrors, setAuthError, setAuthMode, setLoginEmail, setLoginPassword, setLoginTouched, setSignupBoId, setSignupBrokerage, setSignupClientCode, setSignupEmail, setSignupName, setSignupPassword, setSignupTouched, signupBoId, signupBrokerage, signupClientCode, signupEmail, signupName, signupPassword, signupTouched, signupValidationErrors } = ctx;
  const showLoginEmailErr = loginTouched.email && loginValidationErrors.email;
  const showLoginPassErr = loginTouched.password && loginValidationErrors.password;
  const showSignupNameErr = signupTouched.name && signupValidationErrors.name;
  const showSignupCodeErr = signupTouched.clientCode && signupValidationErrors.clientCode;
  const showSignupBoErr =
        (signupTouched.boId || signupBoId.length > 0) && signupValidationErrors.boId;
  const showSignupEmailErr = signupTouched.email && signupValidationErrors.email;
  const showSignupPassErr =
        (signupTouched.password || signupPassword.length > 0) && signupValidationErrors.password;

  return (
  <div className="min-h-screen w-full bg-slate-100 flex items-center justify-center p-4 md:p-8">
          <div className="w-full max-w-6xl bg-white rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-slate-200">
            <div className="lg:col-span-6 bg-[#0B2B4C] text-white p-8 md:p-10 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-xs font-medium text-sky-200 mb-6">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                  <span>Multi-User DSE Analyzer</span>
                </div>
  
                <h1 className="text-3xl md:text-4xl font-bold leading-tight mb-4">
                  বাংলাদেশ শেয়ার বাজারের{' '}
                  <span className="text-amber-400">Multi-Brokerage</span> পোর্টফোলিও ও লাভ-লস ট্র্যাকার
                </h1>
  
                <p className="text-slate-300 text-sm leading-relaxed mb-8">
                  প্রতিটি ইউজারের জন্য সম্পূর্ণ আলাদা ও সুরক্ষিত ওয়ার্কস্পেস। যেকোনো ব্রোকারেজ হাউজের ডেইলি Portfolio Statement এবং Trade Confirmation PDF আপলোড করলেই কমিশনসহ অটোমেটিক লাভ (Green Signal) ও লস (Red Signal) হিসাব হয়ে যাবে।
                </p>
  
                <div className="mb-8">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                    সমর্থিত ব্রোকারেজ হাউজসমূহ (DSE &amp; CSE):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'BRAC EPL',
                      'LankaBangla',
                      'EBL Sec',
                      'IDLC Sec',
                      'City Brok',
                      'UCB Stock',
                      'ICB Sec',
                      'DSE Universal'
                    ].map((broker) => (
                      <span
                        key={broker}
                        className="px-3 py-1 bg-white/10 border border-white/15 rounded-lg text-xs font-medium text-slate-200"
                      >
                        {broker}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
  
              <div className="pt-6 border-t border-white/15">
                <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-3">
                  ডেমো অ্যাকাউন্ট লগইন তথ্য (Tanvir — LankaBangla):
                </p>
                <div className="bg-[#071D34] border border-white/10 rounded-xl p-4 font-mono text-sm space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Demo Login:</span>
                    <span className="text-emerald-300 font-semibold select-all truncate">
                      tanvir@lankabangla.demo
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Demo Password:</span>
                    <span className="text-amber-300 font-semibold select-all">
                      password123
                    </span>
                  </div>
                </div>
              </div>
            </div>
  
            <div className="lg:col-span-6 p-8 md:p-10 flex flex-col justify-center bg-white">
              <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-xl mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthError('');
                  }}
                  className={`py-2.5 px-4 rounded-lg text-sm font-semibold transition-all ${authMode === 'signin'
                    ? 'bg-white text-[#0B2B4C] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  লগইন (Sign In)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError('');
                  }}
                  className={`py-2.5 px-4 rounded-lg text-sm font-semibold transition-all ${authMode === 'signup'
                    ? 'bg-white text-[#0B2B4C] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  নতুন অ্যাকাউন্ট (Create Account)
                </button>
              </div>
  
              {/* <button
                type="button"
                onClick={handleDemoLogin}
                disabled={isAuthLoading}
                className="w-full mb-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#0B2B4C] text-sm font-bold shadow"
              >
                ডেমো দেখুন (Explore demo with 1 year of data)
              </button> */}

              {authError && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-semibold flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{authError}</span>
                </div>
              )}
  
              {authMode === 'signin' ? (
                <form
                  onSubmit={handleSignIn}
                  noValidate
                  method="post"
                  autoComplete="on"
                  className="space-y-5"
                >
                  <div>
                    <label
                      htmlFor="signin-email"
                      className="block text-xs font-semibold text-slate-700 mb-2"
                    >
                      ইমেইল অ্যাড্রেস (Email) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail
                        className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${showLoginEmailErr ? 'text-red-500' : 'text-slate-400'
                          }`}
                      />
                      <input
                        id="signin-email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        value={loginEmail}
                        onBlur={() => setLoginTouched((p) => ({ ...p, email: true }))}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="আপনার ইমেইল লিখুন (যেমন: tanvir@lankabangla.demo)"
                        className={`w-full pl-10 pr-4 py-3 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 transition-all ${showLoginEmailErr
                          ? 'bg-red-50/60 border-2 border-red-500 focus:ring-red-500'
                          : 'bg-slate-50 border border-slate-200 focus:ring-[#0B2B4C] focus:bg-white'
                          }`}
                      />
                    </div>
                    {showLoginEmailErr && (
                      <p className="mt-1.5 text-xs font-semibold text-red-600 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{showLoginEmailErr}</span>
                      </p>
                    )}
                  </div>
  
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label
                        htmlFor="signin-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        পাসওয়ার্ড (Password — কমপক্ষে ৮ অক্ষর) <span className="text-red-500">*</span>
                      </label>
                      {loginPassword.length > 0 && (
                        <span
                          className={`text-[11px] font-bold ${loginPassword.length < 8 ? 'text-red-600' : 'text-emerald-600'
                            }`}
                        >
                          {loginPassword.length}/8 chars
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock
                        className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${showLoginPassErr ? 'text-red-500' : 'text-slate-400'
                          }`}
                      />
                      <input
                        id="signin-password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        value={loginPassword}
                        onBlur={() => setLoginTouched((p) => ({ ...p, password: true }))}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড লিখুন"
                        className={`w-full pl-10 pr-4 py-3 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 transition-all ${showLoginPassErr
                          ? 'bg-red-50/60 border-2 border-red-500 focus:ring-red-500'
                          : 'bg-slate-50 border border-slate-200 focus:ring-[#0B2B4C] focus:bg-white'
                          }`}
                      />
                    </div>
                    {showLoginPassErr && (
                      <p className="mt-1.5 text-xs font-semibold text-red-600 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{showLoginPassErr}</span>
                      </p>
                    )}
                  </div>
  
                  <button
                    type="submit"
                    disabled={isAuthLoading}
                    className="w-full py-3.5 px-6 bg-[#0B2B4C] hover:bg-[#082038] disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2"
                  >
                    <span>{isAuthLoading ? 'যাচাই করা হচ্ছে...' : 'ওয়ার্কস্পেসে প্রবেশ করুন'}</span>
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={handleSignUp}
                  noValidate
                  method="post"
                  autoComplete="on"
                  className="space-y-3.5"
                >
                  <div>
                    <label
                      htmlFor="signup-name"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      বিনিয়োগকারীর নাম (Investor Name) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <User
                        className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${showSignupNameErr ? 'text-red-500' : 'text-slate-400'
                          }`}
                      />
                      <input
                        id="signup-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        value={signupName}
                        onBlur={() => setSignupTouched((p) => ({ ...p, name: true }))}
                        onChange={(e) => setSignupName(e.target.value)}
                        placeholder="যেমন: MD. RAHIM UDDIN"
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 ${showSignupNameErr
                          ? 'bg-red-50/60 border-2 border-red-500 focus:ring-red-500'
                          : 'bg-slate-50 border border-slate-200 focus:ring-[#0B2B4C] focus:bg-white'
                          }`}
                      />
                    </div>
                    {showSignupNameErr && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {showSignupNameErr}
                      </p>
                    )}
                  </div>
  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="signup-code"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Investor / Client Code <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Hash
                          className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${showSignupCodeErr ? 'text-red-500' : 'text-slate-400'
                            }`}
                        />
                        <input
                          id="signup-code"
                          name="clientCode"
                          type="text"
                          value={signupClientCode}
                          onBlur={() => setSignupTouched((p) => ({ ...p, clientCode: true }))}
                          onChange={(e) => setSignupClientCode(e.target.value)}
                          placeholder="যেমন: L84419"
                          className={`w-full pl-9 pr-3 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 ${showSignupCodeErr
                            ? 'bg-red-50/60 border-2 border-red-500 focus:ring-red-500'
                            : 'bg-slate-50 border border-slate-200 focus:ring-[#0B2B4C] focus:bg-white'
                            }`}
                        />
                      </div>
                      {showSignupCodeErr && (
                        <p className="mt-1 text-[11px] font-semibold text-red-600">
                          {showSignupCodeErr}
                        </p>
                      )}
                    </div>
  
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="signup-bo"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          BO ID (১৬ ডিজিট) <span className="text-red-500">*</span>
                        </label>
                        {signupBoId.length > 0 && (
                          <span
                            className={`text-[11px] font-bold ${signupBoId.length !== 16 ? 'text-red-600' : 'text-emerald-600'
                              }`}
                          >
                            {signupBoId.length}/16
                          </span>
                        )}
                      </div>
                      <input
                        id="signup-bo"
                        name="boId"
                        type="text"
                        inputMode="numeric"
                        maxLength={16}
                        value={signupBoId}
                        onBlur={() => setSignupTouched((p) => ({ ...p, boId: true }))}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 16);
                          setSignupBoId(digitsOnly);
                        }}
                        placeholder="12018200..."
                        className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 ${showSignupBoErr
                          ? 'bg-red-50/60 border-2 border-red-500 text-red-700 focus:ring-red-500'
                          : 'bg-slate-50 border border-slate-200 focus:ring-[#0B2B4C] focus:bg-white'
                          }`}
                      />
                      {showSignupBoErr && (
                        <p className="mt-1 text-[11px] font-semibold text-red-600">
                          {showSignupBoErr}
                        </p>
                      )}
                    </div>
                  </div>
  
                  <div>
                    <label
                      htmlFor="signup-broker"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      প্রাথমিক ব্রোকারেজ হাউজ
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <select
                        id="signup-broker"
                        name="brokerage"
                        value={signupBrokerage}
                        onChange={(e) => setSignupBrokerage(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B2B4C] focus:bg-white"
                      >
                        <option>BRAC EPL Stock Brokerage Ltd.</option>
                        <option>LankaBangla Securities Ltd.</option>
                        <option>EBL Securities Ltd.</option>
                        <option>IDLC Securities Ltd.</option>
                        <option>City Brokerage Ltd.</option>
                        <option>UCB Stock Brokerage Ltd.</option>
                        <option>ICB Securities Trading Co. Ltd.</option>
                      </select>
                    </div>
                  </div>
  
                  <div>
                    <label
                      htmlFor="signup-email"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      ইমেইল অ্যাড্রেস (Email) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail
                        className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${showSignupEmailErr ? 'text-red-500' : 'text-slate-400'
                          }`}
                      />
                      <input
                        id="signup-email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        value={signupEmail}
                        onBlur={() => setSignupTouched((p) => ({ ...p, email: true }))}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="investor@gmail.com"
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 ${showSignupEmailErr
                          ? 'bg-red-50/60 border-2 border-red-500 focus:ring-red-500'
                          : 'bg-slate-50 border border-slate-200 focus:ring-[#0B2B4C] focus:bg-white'
                          }`}
                      />
                    </div>
                    {showSignupEmailErr && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {showSignupEmailErr}
                      </p>
                    )}
                  </div>
  
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="signup-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        পাসওয়ার্ড (Password) <span className="text-red-500">*</span>
                      </label>
                      {signupPassword.length > 0 && (
                        <span
                          className={`text-[11px] font-bold ${signupPassword.length < 8 ? 'text-red-600' : 'text-emerald-600'
                            }`}
                        >
                          {signupPassword.length}/8 অক্ষর
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock
                        className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${showSignupPassErr ? 'text-red-500' : 'text-slate-400'
                          }`}
                      />
                      <input
                        id="signup-password"
                        name="new-password"
                        type="password"
                        autoComplete="new-password"
                        value={signupPassword}
                        onBlur={() => setSignupTouched((p) => ({ ...p, password: true }))}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন"
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 ${showSignupPassErr
                          ? 'bg-red-50/60 border-2 border-red-500 text-red-700 focus:ring-red-500'
                          : 'bg-slate-50 border border-slate-200 focus:ring-[#0B2B4C] focus:bg-white'
                          }`}
                      />
                    </div>
                    {showSignupPassErr && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {showSignupPassErr}
                      </p>
                    )}
                  </div>
  
                  <button
                    type="submit"
                    disabled={isAuthLoading}
                    className="w-full py-3 px-6 bg-[#0B2B4C] hover:bg-[#082038] disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-md transition-all"
                  >
                    {isAuthLoading ? 'তৈরি হচ্ছে...' : 'নতুন ওয়ার্কস্পেস তৈরি করুন'}
                  </button>
                </form>
              )}
  
              <p className="text-center text-xs text-slate-400 mt-6">
                প্রতিটি ইউজারের ডাটা সম্পূর্ণ আলাদাভাবে সংরক্ষিত থাকে • {APP_MODE === 'mobile' ? 'Mobile Offline Ready' : 'PostgreSQL Local PC Ready'}
              </p>
            </div>
          </div>
        </div>
  );
}
