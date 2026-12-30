import { useEffect, useState } from 'react';
/** PDFs use a Blob URL, never a blocked top-level data URL. No upload leaves this app. */
export function ReceiptView({receipt,alt,className}:{receipt:string;alt:string;className?:string}){
 const [url,setUrl]=useState('');const pdf=receipt.startsWith('data:application/pdf;base64,');
 useEffect(()=>{if(!pdf)return;const encoded=receipt.split(',')[1]??'';const bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));const object=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));setUrl(object);return()=>URL.revokeObjectURL(object);},[receipt,pdf]);
 return pdf?<a href={url||undefined} download="gebeta-payment-receipt.pdf" className={className}>Download PDF payment receipt</a>:<img src={receipt} alt={alt} className={className}/>;
}
