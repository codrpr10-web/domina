// Authentification, inscription et gestion du lien entre les profils.
function createAppAuthActions(context) {
  const { sb, setAuthError, setAuthSuccess, regPassword, setAuthBusyState, regEmail, regUsername, regRole, setAuthTab, setRegEmail, setRegUsername, setRegPassword, loadAllData, showToast, loginEmail, loginPassword, setLoginEmail, setLoginPassword, setCurrentUser, setLoading, setPushEnabled, setNotifOpen, setNotifSettingsOpen, setJournalModalOpen, setActiveTab, inviteInput, setInviteInput, dogToRemove, isGoddess, removingDog, setRemovingDog, setUnlinkError, goddessId, currentUser, notify } = context;

      const handleRegister = async (e) => {
        e.preventDefault(); setAuthError(''); setAuthSuccess('');
        if (regPassword.length < 6) return setAuthError('Mot de passe : 6 caractères minimum.');
        setAuthBusyState(true);
        try {
          const { data: res, error } = await sb.auth.signUp({
            email: regEmail.trim().toLowerCase(),
            password: regPassword,
            options: { data: { username: regUsername.trim(), role: regRole } }
          });
          if (error) { setAuthError(error.message); return; }
          if (!res.session) {
            setAuthSuccess('Compte créé ! Confirmez votre e-mail puis connectez-vous.');
            setAuthTab('login');
            return;
          }
          setRegEmail(''); setRegUsername(''); setRegPassword('');
          await loadAllData(false, res.session, null, true);
          showToast('Compte créé !');
        } catch (err) {
          setAuthError('Erreur réseau : ' + (err?.message || 'Vérifiez vos 2 clés Supabase.'));
        } finally {
          setAuthBusyState(false);
        }
      };
      const handleLogin = async (e) => {
        e.preventDefault(); setAuthError(''); setAuthSuccess(''); setAuthBusyState(true);
        try {
          const { data: res, error } = await sb.auth.signInWithPassword({ email: loginEmail.trim().toLowerCase(), password: loginPassword });
          if (error) {
            setAuthError(/email not confirmed/i.test(error.message) ? 'Adresse e-mail non confirmée.' : 'Erreur : ' + error.message);
            return;
          }
          setLoginEmail(''); setLoginPassword('');
          const session = res?.session || (await sb.auth.getSession()).data?.session;
          if (session?.user) {
            setCurrentUser((prev) => prev || { id: session.user.id, email: session.user.email });
            setLoading(false);
          }
          await loadAllData(false, session, null, true);
        } catch (err) {
          setAuthError('Erreur réseau : ' + (err?.message || 'Vérifiez vos 2 clés Supabase.'));
        } finally {
          setAuthBusyState(false);
        }
      };
      const handleLogout = async () => {
        await sb.auth.signOut();
        setCurrentUser(null); setPushEnabled(false); setNotifOpen(false); setNotifSettingsOpen(false); setJournalModalOpen(false); setActiveTab('home');
      };
      const handleLinkDog = async (e) => {
        e.preventDefault();
        const { data: res, error } = await sb.rpc('link_dog_to_goddess', { code_input: inviteInput });
        if (error || !res?.ok) return showToast(res?.error || error?.message || 'Code invalide');
        setInviteInput(''); showToast(`Lié à ${res.goddess_name} !`); loadAllData(false);
      };
      const handleConfirmUnlinkDog = async () => {
        if (!dogToRemove || !isGoddess || removingDog) return;
        setRemovingDog(true); setUnlinkError('');
        try {
          const target = dogToRemove;
          let unlinked = false;
          let { data: rpcRes, error: rpcErr } = await sb.rpc('unlink_dog_from_goddess', { dog_id: target.id });
          if (rpcErr && /p_dog_id|target_dog_id|function|signature|argument/i.test(rpcErr.message || '')) {
            const retry = await sb.rpc('unlink_dog_from_goddess', { p_dog_id: target.id });
            rpcRes = retry.data; rpcErr = retry.error;
          }
          if (!rpcErr && (rpcRes === null || rpcRes === undefined || rpcRes?.ok !== false)) {
            unlinked = true;
          } else {
            const { error: updErr } = await sb.from('profiles').update({ linked_goddess_id: null, points: 0 }).eq('id', target.id).eq('linked_goddess_id', goddessId);
            if (updErr) throw updErr;
            unlinked = true;
          }
          if (unlinked) {
            await notify(target.id, `Votre association avec ${currentUser.username} a été retirée.`, 'system', `unlink-${target.id}`);
            setRemovingDog(false); setDogToRemove(null); setUnlinkError('');
            showToast(`${target.username} a été dissocié.`);
            await loadAllData(false);
          }
        } catch (err) {
          const msg = 'Erreur dissociation : ' + (err?.message || err);
          setUnlinkError(msg); showToast(msg); setRemovingDog(false);
        }
      };

  return { handleRegister, handleLogin, handleLogout, handleLinkDog, handleConfirmUnlinkDog };
}
window.createAppAuthActions = createAppAuthActions;
