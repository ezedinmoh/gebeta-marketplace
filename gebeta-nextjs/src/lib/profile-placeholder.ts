/** Portable owner-view data. Replace the fallback in useProfileData/visibleOrders with
 * real services later; remove this module and its two storage keys at that cutover.
 * Contact values below are placeholders, NOT operational destinations. */
import { products } from './catalog';
import { profileAvatar, profileCover } from './profile-assets';
import { readJson, writeJson } from '@/services/storage';
import type { Order, ProfilePreferences } from '@/services/types';

export const placeholderOrdersKey = 'gebeta.placeholder-orders.v1';
const profileKey = 'gebeta.placeholder-profile.v1';
export const placeholderPreferences: ProfilePreferences = { showPhone:true, orderUpdates:true, offers:false, newStores:false, email:true, sms:false };
export const placeholderProfile = { id:'gebeta-team', name:'Gebeta Team', phone:'+251 911 000 000', email:'team@gebeta.et', verified:true, avatar:profileAvatar, cover:profileCover, location:'Addis Ababa, Ethiopia', preferences:placeholderPreferences };
export const supportDetails = { placeholder:true, phone:'+251 911 000 000', telegram:'@GebetaSupport', email:'support@gebeta.et' };
export type PlaceholderProfile = typeof placeholderProfile;
export function getPlaceholderProfile(): PlaceholderProfile { return {...placeholderProfile,...readJson<Partial<PlaceholderProfile>>(profileKey,{},'session')}; }
export function savePlaceholderProfile(patch: Partial<PlaceholderProfile>) { const profile={...getPlaceholderProfile(),...patch}; writeJson(profileKey,profile,'session'); if(typeof window!=='undefined')window.dispatchEvent(new Event('gebeta:profile')); return profile; }
export function createPlaceholderOrders(): Order[] {
  const ids=['20261218001','20261217002','20261215003','20261214004','20261213005','20261212006'];
  const foodIds=['classic-cheeseburger','orange','doro-wat','avocado','margherita','macchiato'];
  const stages=['delivered','picked_up','accepted','delivered','ready','placed'] as const;
  return ids.map((id,index)=>{
    const product=products.find(p=>p.id===foodIds[index])??products[index]!;
    const status=stages[index]!;const date=`2026-12-${id.slice(6,8)}T09:15:00.000Z`;
    const method=index%2?'Direct Bank Transfer':'Chapa';
    return {id,customer_id:'gebeta-team',shop_id:product.vendorId,items:[{productId:product.id,name:product.name,size:'M',quantity:1,unitPrice:product.price}],status,address:'Bole, Addis Ababa, Ethiopia',zone:'Bole',payment_method:method,subtotal:product.price,delivery_fee:40,delivery_minutes:15,rider_id:['ready','picked_up','delivered'].includes(status)?'rider-abel':null,created_at:date,status_times:{placed:date,...(status==='delivered'?{delivered:date}:{})},checkout:{name:placeholderProfile.name,phone:placeholderProfile.phone,location:null,provider:method==='Chapa'?null:'cbe-birr',receipt:null,paymentStatus:'PAID',...(status==='delivered'?{rating:index===0?5:4}:{})}};
  });
}
export function getPlaceholderOrders(): Order[] {
  const saved=readJson<Order[] | null>(placeholderOrdersKey,null);if(saved)return saved;
  const orders=createPlaceholderOrders();
  for(const order of orders)if(order.status==='picked_up')order.status_times={...order.status_times,picked_up:new Date().toISOString()};
  writeJson(placeholderOrdersKey,orders);return orders;
}
export function isPlaceholderOrder(id:string) { return getPlaceholderOrders().some(order=>order.id===id); }
export function mutatePlaceholderOrder(id:string,mutate:(order:Order)=>void) { const orders=getPlaceholderOrders();const order=orders.find(item=>item.id===id);if(!order)throw new Error('Order not found.');mutate(order);writeJson(placeholderOrdersKey,orders);if(typeof window!=='undefined')window.dispatchEvent(new Event('gebeta:orders')); }
export function placeholderTransactions(orders:Order[]) { const payments=orders.map(order=>({id:order.id,orderId:order.id,method:order.payment_method,amount:order.subtotal+order.delivery_fee,refund:false,date:order.created_at}));const refunded=orders.find(order=>order.status==='delivered');return refunded?[...payments,{id:`refund-${refunded.id}`,orderId:refunded.id,method:'Refund',amount:50,refund:true,date:refunded.created_at}]:payments; }
export function savePlaceholderFeedback(category:string,message:string,rating:number){if(!category||message.trim().length<10)throw new Error('Add a category and at least 10 characters of feedback.');if(!Number.isInteger(rating)||rating<1||rating>5)throw new Error('Choose a rating from 1 to 5.');writeJson('gebeta.placeholder-feedback.v1',{category,message,rating},'session');}
