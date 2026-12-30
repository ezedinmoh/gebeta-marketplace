"use client";
import { profileAvatar, profileCover } from "@/lib/profile-assets";
import { Link, useNavigate } from "@/lib/navigation";
import { BadgeCheck, Camera, ChevronRight, UserRound, Phone, LockKeyhole, Image, ShieldCheck, Bell, LogOut } from "lucide-react";
import { ProfileShell, useProfileData } from "./profile-shell";
const settings = [
  {to:"/profile/manage/name", title:"Change Profile Name", sub:"Update your display name", icon:UserRound},
  {to:"/profile/manage/phone", title:"Change Phone Number", sub:"Update your phone number", icon:Phone},
  {to:"/profile/manage/password", title:"Change Password", sub:"Keep your account secure", icon:LockKeyhole},
  {to:"/profile/manage/cover", title:"Update Cover Image", sub:"Change your profile background", icon:Image},
  {to:"/profile/manage/privacy", title:"Privacy & Security", sub:"Manage your privacy settings", icon:ShieldCheck},
  {to:"/profile/manage/notifications", title:"Notifications", sub:"Control your notifications", icon:Bell},
] as const;
export function ProfileManagement() {
  const {account,profile} = useProfileData(); const navigate = useNavigate();
  async function logout() { await account.signOut(); await navigate({to:"/profile",replace:true}); }
  return <ProfileShell title="Profile Management"><section className="profile-identity">
    <img className="profile-cover" src={profile?.cover ?? profileCover} alt="Food collage cover" width={720} height={260} fetchPriority="high"/>
    <Link className="profile-avatar-edit" to="/profile/manage/cover" aria-label="Edit profile photo"><img src={profile?.avatar ?? profileAvatar} alt="Profile avatar" width={106} height={106}/><span><Camera size={16}/></span></Link>
    <h2>{profile.name} {profile.verified && <BadgeCheck size={18} fill="currentColor"/>}</h2><p>{profile.phone}</p><p>{profile.email}</p>
  </section><nav className="profile-setting-links" aria-label="Profile settings">{settings.map(({to,title,sub,icon:Icon}) => <Link to={to} key={to}><Icon size={23}/><div><strong>{title}</strong><small>{sub}</small></div><ChevronRight size={19}/></Link>)}</nav>
  {account.user ? <button className="ot-outline profile-logout" onClick={() => void logout()}><LogOut size={19}/> Log Out</button> : <Link className="ot-outline profile-logout" to="/login" onClick={()=>window.sessionStorage.setItem("gebeta.login.return","/profile")}><LogOut size={19}/> Sign in</Link>}</ProfileShell>;
}
