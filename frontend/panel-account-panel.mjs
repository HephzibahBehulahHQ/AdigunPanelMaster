const translations = {
  en: {
    title: 'Account', signIn: 'Sign in', register: 'Create account', reset: 'Reset password',
    signOut: 'Sign out', guest: 'Continue without an account', email: 'Email address',
    password: 'Password', newPassword: 'New password (at least 12 characters)',
    code: 'Email verification code', verify: 'Verify code', back: 'Back',
    checking: 'Checking your account…', sent: 'Enter the verification code from your email.',
    signedIn: 'You’re signed in.', signedOut: 'You’re signed out.',
    registered: 'Account created. You can now sign in.', resetDone: 'Password reset. Sign in with your new password.',
    credentials: 'Check your email address and password.', invalidCode: 'The code is incorrect or expired.',
    retry: 'Too many attempts. Wait a moment and try again.', unavailable: 'Account service is unavailable. Try again.',
  },
  de: {
    title: 'Konto', signIn: 'Anmelden', register: 'Konto erstellen', reset: 'Passwort zurücksetzen',
    signOut: 'Abmelden', guest: 'Ohne Konto fortfahren', email: 'E-Mail-Adresse',
    password: 'Passwort', newPassword: 'Neues Passwort (mindestens 12 Zeichen)',
    code: 'Bestätigungscode aus der E-Mail', verify: 'Code bestätigen', back: 'Zurück',
    checking: 'Konto wird überprüft…', sent: 'Gib den Bestätigungscode aus deiner E-Mail ein.',
    signedIn: 'Du bist angemeldet.', signedOut: 'Du bist abgemeldet.',
    registered: 'Konto erstellt. Du kannst dich jetzt anmelden.', resetDone: 'Passwort geändert. Melde dich mit deinem neuen Passwort an.',
    credentials: 'Überprüfe deine E-Mail-Adresse und dein Passwort.', invalidCode: 'Der Code ist falsch oder abgelaufen.',
    retry: 'Zu viele Versuche. Warte kurz und versuche es erneut.', unavailable: 'Der Kontodienst ist nicht verfügbar. Versuche es erneut.',
  },
  yo: {
    title: 'Àkọọ́lẹ̀', signIn: 'Wọlé', register: 'Ṣẹ̀dá àkọọ́lẹ̀', reset: 'Tún ọ̀rọ̀ aṣínà ṣe',
    signOut: 'Jáde', guest: 'Tẹ̀síwájú láìsí àkọọ́lẹ̀', email: 'Àdírẹ́sì ímeèlì',
    password: 'Ọ̀rọ̀ aṣínà', newPassword: 'Ọ̀rọ̀ aṣínà tuntun (ó kéré tán àmì 12)',
    code: 'Kóòdù ìmúdájú ímeèlì', verify: 'Jẹ́rìí kóòdù', back: 'Padà',
    checking: 'A ń yẹ àkọọ́lẹ̀ rẹ wò…', sent: 'Tẹ kóòdù ìmúdájú tó wà nínú ímeèlì rẹ.',
    signedIn: 'O ti wọlé.', signedOut: 'O ti jáde.',
    registered: 'A ti ṣẹ̀dá àkọọ́lẹ̀ rẹ. O lè wọlé báyìí.', resetDone: 'A ti tún ọ̀rọ̀ aṣínà rẹ ṣe. Wọlé pẹ̀lú ọ̀rọ̀ aṣínà tuntun.',
    credentials: 'Ṣàyẹ̀wò àdírẹ́sì ímeèlì àti ọ̀rọ̀ aṣínà rẹ.', invalidCode: 'Kóòdù náà kò tọ́ tàbí ó ti parí.',
    retry: 'O ti gbìyànjú jù. Dúró díẹ̀ kí o sì tún gbìyànjú.', unavailable: 'Iṣẹ́ àkọọ́lẹ̀ kò ṣiṣẹ́ báyìí. Tún gbìyànjú.',
  },
  pcm: {
    title: 'Account', signIn: 'Sign in', register: 'Open account', reset: 'Change forgotten password',
    signOut: 'Sign out', guest: 'Continue without account', email: 'Email address',
    password: 'Password', newPassword: 'New password (use at least 12 characters)',
    code: 'Code from your email', verify: 'Check code', back: 'Go back',
    checking: 'We dey check your account…', sent: 'Enter the code wey we send to your email.',
    signedIn: 'You don sign in.', signedOut: 'You don sign out.',
    registered: 'Your account don ready. You fit sign in now.', resetDone: 'Your password don change. Use the new one sign in.',
    credentials: 'Check your email address and password.', invalidCode: 'The code no correct or e don expire.',
    retry: 'You don try too many times. Wait small, then try again.', unavailable: 'Account service no dey available. Try again.',
  },
};

const content={
  preview:['Account preview · Use a test address. Emails and cloud saves are real.','Kontotest · Testadresse verwenden. E-Mails und Cloud-Speicher sind aktiv.','Ìdánwò àkọọ́lẹ̀ · Lo ímeèlì ìdánwò. A máa fi ímeèlì ránṣẹ́, a sì máa fi iṣẹ́ pamọ́ sí awọsánmà.','Account test · Use test email. Real email and cloud save dey work.'],
  hint:['Use your PanelMaster password and an email code to sign in.','Melde dich mit Passwort und E-Mail-Code an.','Lo ọ̀rọ̀ aṣínà àti kóòdù ímeèlì rẹ láti wọlé.','Use your PanelMaster password and email code sign in.'],
  forgot:['Forgot password?','Passwort vergessen?','Ṣé o gbàgbé ọ̀rọ̀ aṣínà?','You forget password?'],
  download:['Download guest project','Gastprojekt herunterladen','Ṣe àgbékalẹ̀ iṣẹ́ àlejò','Download guest project'],
  guestNote:['Signing in starts a clean workspace. Download your guest project first.','Die Anmeldung öffnet einen leeren Arbeitsbereich. Lade dein Gastprojekt vorher herunter.','Ìwọlé á bẹ̀rẹ̀ iṣẹ́ tuntun. Fi iṣẹ́ àlejò pamọ́ sí ẹ̀rọ rẹ kọ́kọ́.','Sign-in go clear this workspace. Download guest work first.'],
  home:['Back to product page','Zur Produktseite','Padà sí ojú ọja','Go back to product page'],
  close:['Close','Schließen','Pa á','Close'],
  profile:['Profile','Profil','Àwòrán ẹni','Profile'],
  avatar:['Profile picture','Profilbild','Àwòrán ẹni','Profile picture'],
  name:['Display name','Anzeigename','Orúkọ ìfihàn','Display name'],
  projects:['My projects','Meine Projekte','Àwọn iṣẹ́ mi','My projects'],
  save:['Save','Speichern','Fipamọ́','Save'],
  titleField:['Project name','Projektname','Orúkọ iṣẹ́','Project name'],
  local:['This browser','Dieser Browser','Ẹ̀rọ aṣàwákiri yìí','This browser'],
  cloud:['Private cloud','Private Cloud','Àwọsánmà àdáni','Private cloud'],
  file:['Device file','Gerätedatei','Fáìlì ẹ̀rọ','Device file'],
  open:['Open','Öffnen','Ṣí','Open'],
  rename:['Rename','Umbenennen','Yí orúkọ padà','Rename'],
  saved:['Saved and checked','Gespeichert und geprüft','A ti fi pamọ́, a sì ti yẹ̀ ẹ́ wò','We save am and check am'],
  downloaded:['Download requested. Check your Downloads folder.','Download angefordert. Bitte prüfe deine Downloads.','Wo àpò àwọn fáìlì tí o gbà sílẹ̀.','Check your Downloads folder.'],
  conflict:['Project changed. Open My projects again.','Projekt geändert. Öffne Meine Projekte erneut.','Iṣẹ́ ti yí padà. Ṣí àwọn iṣẹ́ mi lẹ́ẹ̀kan sí i.','Project don change. Open My projects again.'],
  empty:['No saved projects here.','Keine gespeicherten Projekte.','Kò sí iṣẹ́ níbí.','No saved project here.'],
  replace:['Replace the open drawing? Save your changes first.','Zeichnung ersetzen? Änderungen vorher speichern.','Rọ́pò iṣẹ́ yìí? Fi àwọn àtúnṣe pamọ́ kọ́kọ́.','Replace this drawing? Save changes first.'],
  noDrawing:['Open a supported panel project first.','Öffne zuerst ein unterstütztes Schaltschrankprojekt.','Ṣí iṣẹ́ pánẹ́ẹ̀lì tí a fọwọ́ sí kọ́kọ́.','Open panel project first.'],
  locked:['Guest time ended. Sign in or download your project.','Gastzeit abgelaufen. Anmelden oder Projekt herunterladen.','Àkókò àlejò ti parí. Wọlé tàbí gba iṣẹ́ rẹ sílẹ̀.','Guest time don finish. Sign in or download work.'],
  leave:['Sign out and clear work across all tabs? Save changes first.','Abmelden und alle Tabs leeren? Änderungen vorher speichern.','Jáde kí o sì pa gbogbo iṣẹ́ tó ṣí? Fipamọ́ kọ́kọ́.','Sign out and clear all tabs? Save changes first.'],
  remove:['Remove photo','Foto entfernen','Yọ àwòrán','Remove picture'],
  error:['Could not complete this action. Check the connection and try again.','Aktion fehlgeschlagen. Prüfe die Verbindung und versuche es erneut.','Ṣàyẹ̀wò àsopọ̀ rẹ kí o tún gbìyànjú.','Check connection and try again.'],
  retryAccess:['Retry','Erneut versuchen','Gbìyànjú lẹ́ẹ̀kan sí i','Try again'],
  trial:['Guest time remaining','Verbleibende Gastzeit','Àkókò tó kù fún àlejò','Guest time wey remain'],
};
export function words(){
  const lang=document.documentElement.lang;
  const i=Math.max(0,['en','de','yo','pcm'].indexOf(lang));
  return {...(translations[lang]??translations.en),...Object.fromEntries(Object.entries(content).map(([k,a])=>[k,a[i]]))};
}
export function el(tag,text='',props={}){
  return Object.assign(document.createElement(tag),{textContent:text},props);
}
export function field(form,title,type,value='',maxLength=100){
  const label=el('label',title);
  const input=el('input','',{type,value,maxLength,required:true});
  label.append(input);form.append(label);return input;
}
export async function thumbnail(file){
  if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>5000000)throw Error('avatar');
  const img=await createImageBitmap(file);
  const c=el('canvas','',{width:160,height:160});
  const size=Math.min(img.width,img.height);
  c.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,160,160);
  img.close();return c.toDataURL('image/jpeg',.84);
}
