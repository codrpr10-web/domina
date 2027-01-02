// Écran d'authentification (connexion / inscription) extrait de index.html
(() => {
  function AuthScreen(props) {
    const {
      authTab, setAuthTab, authError, setAuthError, authSuccess, authBusy,
      showPassword, setShowPassword,
      regEmail, setRegEmail, regUsername, setRegUsername, regPassword, setRegPassword,
      regRole, setRegRole, handleRegister,
      loginEmail, setLoginEmail, loginPassword, setLoginPassword, handleLogin,
    } = props;
    const isReg = authTab === 'register';
    return (
      <div className="min-h-[100dvh] ios-safe-top ios-safe-bottom bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#2a200a]/55 via-[#070708] to-[#070708] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#111114]/95 border border-[#3d321c] rounded-3xl p-6 shadow-[0_24px_60px_rgba(0,0,0,0.85)] space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#1a150b] border border-[#d4af37]/50 text-[#e7c86b] flex items-center justify-center shrink-0"><Icons.Crown className="w-6 h-6" /></div>
            <div>
              <h1 className="font-editorial text-3xl font-bold tracking-wide gold-text">{isReg ? 'Créer un compte' : 'Régence'}</h1>
              <p className="text-xs text-[#a69e8e]">{isReg ? 'E-mail, pseudo et mot de passe requis' : 'Édition Noir & Or • Salon privé'}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#070708] border border-[#2c2518]">
            <button type="button" onClick={() => { setAuthTab('login'); setAuthError(''); }} className={`py-2.5 rounded-xl text-xs font-bold transition ${!isReg ? 'gold-btn' : 'text-[#9e947f] hover:text-[#f5f2eb]'}`}>Se connecter</button>
            <button type="button" onClick={() => { setAuthTab('register'); setAuthError(''); }} className={`py-2.5 rounded-xl text-xs font-bold transition ${isReg ? 'gold-btn' : 'text-[#9e947f] hover:text-[#f5f2eb]'}`}>S'inscrire</button>
          </div>
          {authError && <div className="p-3.5 rounded-2xl bg-[#241013] border border-[#7f1d1d] text-xs text-[#fca5a5]">{authError}</div>}
          {authSuccess && <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-700/50 text-xs text-emerald-200">{authSuccess}</div>}
          {isReg ? (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div><label className="block text-[11px] font-medium text-[#a69e8e] mb-1.5">Adresse e-mail *</label><input type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#d4af37]" /></div>
              <div><label className="block text-[11px] font-medium text-[#a69e8e] mb-1.5">Pseudo *</label><input type="text" required value={regUsername} onChange={(e) => setRegUsername(e.target.value)} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#d4af37]" /></div>
              <div>
                <label className="block text-[11px] font-medium text-[#a69e8e] mb-1.5">Mot de passe * (6 car. min.)</label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} required minLength={6} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-4 py-3 pr-11 text-sm focus:outline-none focus:border-[#d4af37]" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9e947f]">{showPassword ? <Icons.EyeOff className="w-4 h-4" /> : <Icons.Eye className="w-4 h-4" />}</button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-0.5">
                <button type="button" onClick={() => setRegRole('goddess')} className={`p-3.5 rounded-2xl border text-left transition ${regRole === 'goddess' ? 'border-[#d4af37] bg-[#1a150b] text-[#f7f3e8]' : 'border-[#2c2518] bg-[#070708] text-[#9e947f]'}`}><Icons.Crown className="w-5 h-5 text-[#e5c158] mb-1.5" /><div className="font-bold text-sm">Déesse</div></button>
                <button type="button" onClick={() => setRegRole('dog')} className={`p-3.5 rounded-2xl border text-left transition ${regRole === 'dog' ? 'border-[#d4af37] bg-[#1a150b] text-[#f7f3e8]' : 'border-[#2c2518] bg-[#070708] text-[#9e947f]'}`}><Icons.Heart className="w-5 h-5 text-[#d4af37] mb-1.5" /><div className="font-bold text-sm">Chien</div></button>
              </div>
              <button type="submit" disabled={authBusy} className="w-full py-3.5 rounded-xl gold-btn font-extrabold text-sm disabled:opacity-50">{authBusy ? 'Création en cours...' : 'Créer mon compte'}</button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div><label className="block text-[11px] font-medium text-[#a69e8e] mb-1.5">Adresse e-mail</label><input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#d4af37]" /></div>
              <div>
                <label className="block text-[11px] font-medium text-[#a69e8e] mb-1.5">Mot de passe</label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-4 py-3 pr-11 text-sm focus:outline-none focus:border-[#d4af37]" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9e947f]">{showPassword ? <Icons.EyeOff className="w-4 h-4" /> : <Icons.Eye className="w-4 h-4" />}</button>
                </div>
              </div>
              <button type="submit" disabled={authBusy} className="w-full py-3.5 rounded-xl gold-btn font-extrabold text-sm disabled:opacity-50">{authBusy ? 'Connexion...' : 'Se connecter'}</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  window.AuthScreen = AuthScreen;
})();
