"use client";
import { getPlaceholderProfile, getPlaceholderOrders, savePlaceholderProfile } from "@/lib/profile-placeholder";
import { profileAvatar, profileCover } from "@/lib/profile-assets";
import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@/lib/navigation";
import { ProfileShell, useProfileData } from "./profile-shell";
import { changePassword, updatePhone, updateProfile, updateCover, updatePreferences, defaultProfilePreferences, exportAccountData, deleteAccount } from "@/services/auth-service";
import { normalizedEthiopianPhone, passwordStrength } from "@/lib/profile";
import { gebetaApi, type ApiNotification } from "@/lib/gebeta-api";
import type { ProfilePreferences } from "@/services/types";
import { Switch } from "./ui/switch";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "./ui/alert-dialog";

export type SettingKind = "name" | "phone" | "password" | "cover" | "privacy" | "notifications";
const titles = {name:"Change Profile Name",phone:"Change Phone Number",password:"Change Password",cover:"Cover & Photo",privacy:"Privacy & Security",notifications:"Notifications"};
function downloadData(data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:"application/json"}));
  const a = document.createElement('a'); a.href=url; a.download='gebeta-my-data.json'; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url),30000);
}
async function readProfileImage(file: File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5*1024*1024) throw new Error('Choose a JPG, PNG or WebP image under 5 MB.');
  const image = await createImageBitmap(file); const scale = Math.min(1,1000 / Math.max(image.width,image.height)); const canvas = document.createElement('canvas'); canvas.width = Math.max(1,Math.round(image.width*scale)); canvas.height = Math.max(1,Math.round(image.height*scale));
  const ctx = canvas.getContext('2d'); if (!ctx) { image.close(); throw new Error('We could not open this image.'); } ctx.drawImage(image,0,0,canvas.width,canvas.height); image.close(); return canvas.toDataURL('image/webp',.82);
}
function NotificationInbox({ signedIn }: { signedIn: boolean }) {
  const [items, setItems] = useState<ApiNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);

  async function load() {
    if (!signedIn) return;
    setLoading(true);
    try {
      const res = await gebetaApi.notifications.list(20);
      setItems(res.notifications);
      setUnread(res.unreadCount);
    } catch {
      // Keep UI quiet when offline or unauthenticated.
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [signedIn]);

  if (!signedIn) return null;

  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <h3>Inbox {unread > 0 ? `(${unread} unread)` : ""}</h3>
        {unread > 0 && (
          <button
            type="button"
            className="ot-outline"
            onClick={() => void gebetaApi.notifications.readAll().then(() => load())}
          >
            Mark all read
          </button>
        )}
      </div>
      {loading && <p className="profile-note">Loading notifications…</p>}
      {!loading && items.length === 0 && <p className="profile-note">No notifications yet.</p>}
      {items.map((n) => (
        <div
          key={n.id}
          className="profile-toggle"
          style={{ alignItems: "flex-start", gap: 12, opacity: n.read ? 0.7 : 1 }}
        >
          <div>
            <strong>{n.title}</strong>
            <p className="profile-note" style={{ margin: 0 }}>{n.body}</p>
          </div>
          {!n.read && (
            <button
              type="button"
              className="ot-outline"
              onClick={() => void gebetaApi.notifications.markRead(n.id).then(() => load())}
            >
              Mark read
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function ProfileSetting({kind}:{kind:SettingKind}) {
  const {account,profile} = useProfileData(); const qc=useQueryClient(); const navigate=useNavigate();
  const [name,setName]=useState(''); const [phone,setPhone]=useState(''); const [code,setCode]=useState(''); const [confirming,setConfirming]=useState(false);
  const [current,setCurrent]=useState(''); const [password,setPassword]=useState(''); const [confirm,setConfirm]=useState(''); const [show,setShow]=useState(false);
  const [cover,setCover]=useState(profileCover); const [avatar,setAvatar]=useState(profileAvatar);
  const [message,setMessage]=useState(''); const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const [deleting,setDeleting]=useState(false);
  const prefs={...defaultProfilePreferences,...profile?.preferences};
  useEffect(()=>{setName(profile.name);setPhone(profile.phone);},[profile.name,profile.phone]);
  useEffect(()=>{setCover(profile?.cover??profileCover);setAvatar(profile?.avatar??profileAvatar);},[profile?.cover,profile?.avatar]);
  async function run(action:()=>Promise<void>,text:string) {setBusy(true);setMessage('');setError('');try{await action();await account.refresh();await qc.invalidateQueries({queryKey:['private','profile']});setMessage(text);}catch(cause){setError(cause instanceof Error?cause.message:'Your changes could not be saved.');}finally{setBusy(false);}}
  function submit(event:FormEvent) {
    event.preventDefault();
    if(!account.user){
      if(kind==='phone'&&!confirming){try{normalizedEthiopianPhone(phone);setConfirming(true);setError('');}catch(cause){setError(cause instanceof Error?cause.message:'Check your phone number.');}return;}
      void run(async()=>{
        if(kind==='name'){if(name.trim().length<2)throw new Error('Enter your full name.');savePlaceholderProfile({name:name.trim()});}
        if(kind==='phone'){if(code!=='123456')throw new Error('Enter the six-digit confirmation code.');savePlaceholderProfile({phone:normalizedEthiopianPhone(phone)});}
        if(kind==='password'){if(password.length<8)throw new Error('Use at least 8 characters for your password.');if(password!==confirm)throw new Error('The two passwords do not match.');}
        if(kind==='cover')savePlaceholderProfile({cover,avatar});
      },kind==='password'?'Your password settings were checked for this session; no account password was changed.':'Your changes are saved for this session.');return;
    }
    const id=account.user.id;
    if(kind==='name'){if(name.trim().length<2){setError('Enter your full name.');return;}void run(async()=>{await updateProfile(id,name,account.phone);},'Your profile name is saved.');}
    if(kind==='phone'){if(!confirming){try{normalizedEthiopianPhone(phone);setConfirming(true);setError('');}catch(cause){setError(cause instanceof Error?cause.message:'Check your phone number.');}return;}void run(()=>updatePhone(id,phone,code),'Your phone number is saved.');}
    if(kind==='password')void run(()=>changePassword(id,current,password,confirm),'Your password is changed.');
    if(kind==='cover')void run(()=>updateCover(id,cover,avatar),'Your cover and photo are saved.');
  }
  function toggle(key:keyof ProfilePreferences,value:boolean) {void run(async()=>{if(account.user)await updatePreferences(account.user.id,{[key]:value});else savePlaceholderProfile({preferences:{...prefs,[key]:value}});},'Your preferences are saved.');}
  async function upload(file:File|undefined,target:'cover'|'avatar') {if(!file)return;setError('');try{const url=await readProfileImage(file);if(target==='cover')setCover(url);else setAvatar(url);}catch(cause){setError(cause instanceof Error?cause.message:'Could not open image.');}}
  return <ProfileShell title={titles[kind]}><section className="profile-card profile-settings-card">
  <form onSubmit={submit} className="profile-form">
  {kind==='name'&&<><h2>What should we call you?</h2><p>This name appears on your profile and orders.</p><label>Full name<input value={name} onChange={e=>setName(e.target.value)} minLength={2} maxLength={100} autoComplete="name" required/></label></>}
  {kind==='phone'&&<><h2>Stay connected to your delivery</h2><label>Phone number<input type="tel" value={phone} onChange={e=>{setPhone(e.target.value);setConfirming(false);}} placeholder="+251911234567" autoComplete="tel" required/></label>{confirming&&<><p className="profile-note">SMS delivery is not connected in this portable version. Use the local confirmation code 123456.</p><label>Confirmation code<input value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required/></label></>}</>}
  {kind==='password'&&<><h2>Keep your account secure</h2><label>Current password<input type={show?'text':'password'} value={current} onChange={e=>setCurrent(e.target.value)} autoComplete="current-password" required/></label><label>New password<input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" minLength={8} required/></label><div className="profile-strength"><meter min={0} max={4} value={passwordStrength(password)} aria-label="Password strength"/><small>{['Use 8+ characters','Getting started','Fair','Good','Strong'][passwordStrength(password)]}</small></div><label>Confirm new password<input type={show?'text':'password'} value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password" required/></label><label className="profile-check"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/>Show passwords</label></>}
  {kind==='cover'&&<><div className="profile-image-preview"><img src={cover} alt="Selected profile cover" width={720} height={260}/><img src={avatar} alt="Selected portrait" width={96} height={96}/></div><h2>Make it yours</h2><div className="profile-cover-presets">{[profileCover,'/assets/hero-market.webp','/assets/offer-juice-trio-banner.webp'].map(src=><button type="button" key={src} aria-label={`Choose ${src.split('/').pop()} cover`} aria-pressed={cover===src} onClick={()=>setCover(src)}><img src={src} alt="" width={140} height={72}/></button>)}</div><label>Upload cover<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void upload(e.target.files?.[0],'cover')}/></label><label>Upload profile photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void upload(e.target.files?.[0],'avatar')}/></label></>}
  {(['name','phone','password','cover'] as string[]).includes(kind)&&<button className="ot-primary" disabled={busy}>{busy?'Saving…':kind==='phone'&&!confirming?'Continue':'Save Changes'}</button>}
  </form>
  {kind==='notifications'&&<><h2>Choose what you hear from us</h2><p>Your choices are saved on your account. Email and SMS delivery need a connected provider.</p>{([['orderUpdates','Order updates'],['offers','Offers & promotions'],['newStores','New stores'],['email','Email notifications'],['sms','SMS notifications']] as const).map(([key,label])=><div className="profile-toggle" key={key}><label htmlFor={key}>{label}</label><Switch id={key} checked={prefs[key]} onCheckedChange={value=>toggle(key,value)} disabled={busy}/></div>)}<NotificationInbox signedIn={Boolean(account.user)}/></>}
  {kind==='privacy'&&<><h2>Your information, your choice</h2><div className="profile-toggle"><label htmlFor="showPhone">Show phone to riders</label><Switch id="showPhone" checked={prefs.showPhone} onCheckedChange={value=>toggle('showPhone',value)} disabled={busy}/></div><button className="ot-outline" onClick={()=>setMessage('This version supports a local session only. Cross-device sign-out is not connected.')}>Sign out other devices</button><button className="ot-outline" onClick={()=>{void run(async()=>{downloadData(account.user?await exportAccountData(account.user.id):{profile:getPlaceholderProfile(),orders:getPlaceholderOrders()});},'Your account data is downloaded.');}}>Download My Data</button><button className="profile-danger" onClick={()=>setDeleting(true)}>Delete Account</button><p className="profile-note">Deleting removes this account and its orders from your local account. It cannot be undone.</p></>}
  {message&&<><p className="profile-success" role="status">{message}</p><Link className="ot-outline" to="/profile/manage">Back to Profile Management</Link></>}{error&&<p className="journey-error" role="alert">{error}</p>}
  </section><AlertDialog open={deleting} onOpenChange={setDeleting}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete your account?</AlertDialogTitle><AlertDialogDescription>Your account and order history on your local account will be permanently removed.</AlertDialogDescription></AlertDialogHeader><label>Current password<input className="profile-dialog-input" type="password" value={current} onChange={e=>setCurrent(e.target.value)} autoComplete="current-password"/></label><AlertDialogFooter><AlertDialogCancel>Keep Account</AlertDialogCancel><AlertDialogAction onClick={()=>{void run(async()=>{if(account.user){await deleteAccount(account.user.id,current);await account.refresh();await navigate({to:'/profile',replace:true});}},account.user?'':'There is no account to delete. Your profile remains available.');}}>Delete Account</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></ProfileShell>;
}
