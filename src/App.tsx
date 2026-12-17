import { useEffect, useMemo, useState } from 'react'
import {
  ShoppingBag, Menu, X, Search, Heart, ArrowRight,
  Camera, MessageCircle, Plus, Minus, Trash2,
  Globe, Flower2, HandHeart, Leaf
} from 'lucide-react'
import './style.css'
import { supabase } from './lib/supabase'
import { trackEvent } from './lib/analytics'

const translations = {
fr: {
home:'Accueil',shop:'Boutique',story:'Notre histoire',contact:'Contact',
tag:'ARTISANAT MAROCAIN AUTHENTIQUE',
title:'La beauté du fait main.',
intro:'Des créations uniques en raphia, façonnées avec passion par nos artisanes.',
discover:'Découvrir la collection',collections:'NOS CRÉATIONS',emptyCatalogue:'Notre catalogue se prépare. Revenez bientôt découvrir nos créations.',productCount:'produits',
collection:'L’art de la raphia',all:'Tout voir',bags:'Sacs',
shoes:'Chaussures',accessories:'Accessoires',add:'Ajouter au panier',
cart:'Votre panier',empty:'Votre panier est vide.',total:'Total',
order:'Commander sur WhatsApp',close:'Continuer mes achats',
customerName:'Votre nom complet',customerPhone:'Votre téléphone',
customerEmail:'Votre e-mail (facultatif)',deliveryAddress:'Adresse de livraison',
savingOrder:'Enregistrement de la commande...',
orderFailed:'Impossible d’enregistrer la commande. Réessayez.',
whatsappNumberRequired:'Configurez un numéro WhatsApp international valide dans les paramètres de la boutique.',
demoCheckout:'Ajoutez d’abord de vrais produits depuis le tableau de bord.',
orderWhatsAppIntro:'Bonjour Sabil Raphia ! Voici ma commande n°',
about:'NOTRE HISTOIRE',aboutTitle:'Un savoir-faire, une passion, un héritage.',
aboutText:'Au cœur du Maroc, nos artisanes perpétuent un savoir-faire traditionnel en transformant le raphia en créations uniques.',
values:'NOS VALEURS',hand:'Fait main',auth:'Authenticité',
natural:'Naturel',made:'FAIT MAIN AU MAROC',search:'Rechercher un produit...',
newsletter:'Restons en contact',footer:'Créations artisanales marocaines.'
},
en: {
home:'Home',shop:'Shop',story:'Our story',contact:'Contact',
tag:'AUTHENTIC MOROCCAN CRAFTSMANSHIP',
title:'The beauty of handmade.',
intro:'Unique raffia creations, crafted with passion by our artisans.',
discover:'Discover the collection',collections:'OUR CREATIONS',emptyCatalogue:'Our catalogue is being prepared. Please check back soon.',productCount:'products',
collection:'The art of raffia',all:'View all',bags:'Bags',
shoes:'Shoes',accessories:'Accessories',add:'Add to basket',
cart:'Your basket',empty:'Your basket is empty.',total:'Total',
order:'Order on WhatsApp',close:'Continue shopping',
customerName:'Full name',customerPhone:'Phone number',
customerEmail:'Email (optional)',deliveryAddress:'Delivery address',
savingOrder:'Saving your order...',
orderFailed:'Could not save the order. Please try again.',
whatsappNumberRequired:'Please configure a valid international WhatsApp number in store settings.',
demoCheckout:'Please add real products through the admin dashboard first.',
orderWhatsAppIntro:'Hello Sabil Raphia! Here is my order #',
about:'OUR STORY',aboutTitle:'A skill, a passion, a heritage.',
aboutText:'At the heart of Morocco, our artisans preserve traditional skills, transforming raffia into unique handmade creations.',
values:'OUR VALUES',hand:'Handmade',auth:'Authenticity',
natural:'Natural',made:'HANDMADE IN MOROCCO',search:'Search products...',
newsletter:'Stay in touch',footer:'Moroccan handmade creations.'
},
ar: {
home:'الرئيسية',shop:'المتجر',story:'قصتنا',contact:'اتصل بنا',
tag:'صناعة تقليدية مغربية أصيلة',
title:'جمال الصناعة اليدوية.',
intro:'إبداعات فريدة من الرافيا تصنعها حرفياتنا بكل شغف وإتقان.',
discover:'اكتشفوا المجموعة',collections:'إبداعاتنا',emptyCatalogue:'نعمل على تجهيز مجموعتنا. زورونا قريبا لاكتشاف إبداعاتنا.',productCount:'منتجات',
collection:'فن الرافيا',all:'الكل',bags:'حقائب',
shoes:'أحذية',accessories:'إكسسوارات',add:'أضف إلى السلة',
cart:'سلة المشتريات',empty:'سلتكم فارغة.',total:'المجموع',
order:'اطلب عبر واتساب',close:'مواصلة التسوق',
customerName:'الاسم الكامل',customerPhone:'رقم الهاتف',
customerEmail:'البريد الإلكتروني (اختياري)',deliveryAddress:'عنوان التوصيل',
savingOrder:'جارٍ حفظ الطلب...',
orderFailed:'تعذر حفظ الطلب. يرجى المحاولة مرة أخرى.',
whatsappNumberRequired:'يرجى إعداد رقم واتساب دولي صالح في إعدادات المتجر.',
demoCheckout:'يرجى إضافة منتجات حقيقية من لوحة الإدارة أولا.',
orderWhatsAppIntro:'مرحبا سبيل رافيا! هذا طلبي رقم ',
about:'قصتنا',aboutTitle:'حرفة، شغف، وتراث.',
aboutText:'في قلب المغرب تحافظ حرفياتنا على المهارات التقليدية من خلال تحويل الرافيا إلى إبداعات فريدة.',
values:'قيمنا',hand:'صناعة يدوية',auth:'الأصالة',
natural:'مواد طبيعية',made:'صنع يدويا في المغرب',search:'ابحث عن منتج...',
newsletter:'ابقوا على تواصل',footer:'إبداعات حرفية مغربية.'
}
}

type Lang = 'fr'|'en'|'ar'
type Product = {id:string;name:string;category:string;price:number;image?:string|null}
type StoreCategory = {id:string;slug:string;name:any}

const INSTAGRAM='https://www.instagram.com/sabilraphia/'
const CURRENT_YEAR = new Date().getFullYear()

export default function App(){
const [lang,setLang]=useState<Lang>('fr')
const [category,setCategory]=useState('all')
const [cart,setCart]=useState<{id:string;quantity:number}[]>([])
const [products,setProducts]=useState<Product[]>([]);
const [categories,setCategories]=useState<StoreCategory[]>([]);
const [whatsapp,setWhatsapp]=useState('')
const [logoUrl,setLogoUrl]=useState('')
const [customerName,setCustomerName]=useState('')
const [customerPhone,setCustomerPhone]=useState('')
const [customerEmail,setCustomerEmail]=useState('')
const [deliveryAddress,setDeliveryAddress]=useState('')
const [submitting,setSubmitting]=useState(false)
const [checkoutError,setCheckoutError]=useState('')
const [catalogueLoading,setCatalogueLoading]=useState(true)
const [cartOpen,setCartOpen]=useState(false)
const [mobile,setMobile]=useState(false)
const [searchOpen,setSearchOpen]=useState(false)
const [search,setSearch]=useState('')
const [favorites,setFavorites]=useState<string[]>([])
const t=translations[lang]
const rtl=lang==='ar'

useEffect(()=>{
  let active=true
  async function loadStore(){
    if(!supabase){setCatalogueLoading(false);return}
    try{
      const [productResult,categoryResult,settingsResult]=await Promise.all([
        supabase.from('products')
          .select('id,name,price_mad,image_urls,categories(slug)')
          .eq('is_active',true).order('sort_order'),
        supabase.from('categories')
          .select('id,slug,name').eq('is_active',true).order('sort_order'),
        supabase.from('site_settings').select('key,value')
      ])
      if(!active)return
      if(productResult.error)throw productResult.error
      const categoryRows=categoryResult.data||[]
      setCategories(categoryRows.map((row:any)=>({
        id:String(row.id),slug:String(row.slug),name:row.name
      })))

      const rows=productResult.data||[]
      const mapped:Product[]=rows.map((row:any)=>{
        const relation=Array.isArray(row.categories)?row.categories[0]:row.categories
        const nameValue=row.name
        const name=typeof nameValue==='string'?nameValue:
          nameValue?.[lang]||nameValue?.fr||nameValue?.en||''
        const image=Array.isArray(row.image_urls)?row.image_urls[0]||null:null
        return {id:String(row.id),name,category:relation?.slug||'',price:Number(row.price_mad||0),image}
      })
      setProducts(mapped)
      const setting=(settingsResult.data||[]).find((item:any)=>
        ['contact','whatsapp_number','whatsapp'].includes(item.key))
      const logoSetting=(settingsResult.data||[]).find((item:any)=>item.key==='logo_url')
      if(setting){
        const value=setting.value
        setWhatsapp(typeof value==='string'?value:
          value?.whatsapp||value?.number||value?.phone||value?.value||'')
      }
      if(logoSetting){
        const value=logoSetting.value
        setLogoUrl(typeof value==='string'?value:value?.url||'')
      }
    }catch(error){
      console.error('Sabil Raphia database:',error)
      setProducts([]);
      setCategories([]);
    }finally{
      if(active)setCatalogueLoading(false)
    }
  }
  void loadStore()
  return ()=>{active=false}
},[lang])

useEffect(()=>{
  void trackEvent('page_view',{language:lang})
},[lang])

const visible=useMemo(()=>products.filter(p=>
(category==='all'||p.category===category)&&
p.name.toLowerCase().includes(search.toLowerCase())
),[products,category,search])

const count=cart.reduce((s,i)=>s+i.quantity,0)
const total=cart.reduce((s,i)=>s+(products.find(p=>p.id===i.id)?.price||0)*i.quantity,0)

function add(id:string){
const product=products.find(p=>p.id===id)
if(product)void trackEvent('add_to_cart',{productId:id,language:lang,metadata:{product_name:product.name}})
setCart(old=>{const found=old.find(x=>x.id===id);return found?old.map(x=>x.id===id?{...x,quantity:x.quantity+1}:x):[...old,{id,quantity:1}]})
setCartOpen(true)
}
function quantity(id:string,n:number){
setCart(old=>old.map(x=>x.id===id?{...x,quantity:x.quantity+n}:x).filter(x=>x.quantity>0))
}
async function order(){
setCheckoutError('')
const name=customerName.trim()
const phone=customerPhone.trim()
const email=customerEmail.trim()
const address=deliveryAddress.trim()
const number=whatsapp.replace(/\D/g,'')

if(name.length<2){setCheckoutError(t.customerName+': minimum 2 caractères.');return}
if(phone.replace(/\D/g,'').length<9){setCheckoutError(t.customerPhone+': numéro invalide.');return}
if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setCheckoutError(t.customerEmail+': adresse invalide.');return}
if(address.length<5){setCheckoutError(t.deliveryAddress+': adresse incomplète.');return}
if(!/^\d{9,15}$/.test(number)){setCheckoutError(t.whatsappNumberRequired);return}
if(!supabase){setCheckoutError('Supabase is not configured.');return}
if(cart.some(item=>item.id.startsWith('demo-'))){setCheckoutError(t.demoCheckout);return}
if(!cart.length)return

const popup=window.open('about:blank','_blank')
setSubmitting(true)

try{
const {data,error}=await supabase.functions.invoke('create-order',{
body:{
customer_name:name,
customer_phone:phone,
customer_email:email||null,
delivery_address:address,
language:lang,
items:cart.map(item=>({id:item.id,quantity:item.quantity}))
}
})

if(error||!data?.ok){
throw new Error(data?.error||error?.message||t.orderFailed)
}

const lines=(data.items||[]).map((item:any)=>
`${item.name} x ${item.quantity} — ${item.subtotal} MAD`
)
const message=`${t.orderWhatsAppIntro}${data.order_number}\n${name}\n${phone}\n${address}\n${lines.join('\n')}\n${t.total}: ${data.total_mad} MAD`
const url=`https://wa.me/${number}?text=${encodeURIComponent(message)}`

void trackEvent('whatsapp_click',{
language:lang,
metadata:{order_number:data.order_number,item_count:count,total_mad:data.total_mad}
})

setCart([])
setCustomerName('')
setCustomerPhone('')
setCustomerEmail('')
setDeliveryAddress('')
setCartOpen(false)

if(popup&&!popup.closed){
popup.location.href=url
}else{
window.location.href=url
}
}catch(error){
if(popup&&!popup.closed)popup.close()
setCheckoutError(error instanceof Error?error.message:t.orderFailed)
}finally{
setSubmitting(false)
}
}

return <div className={rtl?'app rtl':'app'} dir={rtl?'rtl':'ltr'}>
<div className="announcement">{t.made} ✦ ARTISANAT MAROCAIN</div>
<header className="header">
<button className="icon-button mobile-menu" onClick={()=>setMobile(!mobile)}>{mobile?<X/>:<Menu/>}</button>
<a href="#home" className="brand">{logoUrl?<img src={logoUrl} alt="Sabil Raphia" style={{width:52,height:52,objectFit:"contain"}}/>:<span className="brand-mark">س</span>}<span className="brand-name">SABIL <b>RAPHIA</b><small>ARTISANAT MAROCAIN</small></span></a>
<nav className={mobile?'nav nav-open':'nav'}>
<a href="#home">{t.home}</a><a href="#shop">{t.shop}</a><a href="#story">{t.story}</a><a href="#contact">{t.contact}</a>
</nav>
<div className="header-actions">
<div className="language-picker"><Globe size={17}/><select value={lang} onChange={e=>setLang(e.target.value as Lang)}><option value="fr">FR</option><option value="ar">AR</option><option value="en">EN</option></select></div>
<button className="icon-button" onClick={()=>setSearchOpen(!searchOpen)}><Search/></button>
<button className="icon-button cart-trigger" onClick={()=>setCartOpen(true)}><ShoppingBag/><span>{count}</span></button>
</div>
</header>

{searchOpen&&<div className="search-bar"><Search/><input placeholder={t.search} value={search} onChange={e=>setSearch(e.target.value)}/><button onClick={()=>{setSearch('');setSearchOpen(false)}}><X/></button></div>}

<main>
<section className="hero" id="home">
<div className="hero-pattern"/>
<div className="hero-content">
<span className="eyebrow">{t.tag}</span>
<h1>{t.title}</h1><p>{t.intro}</p>
<a href="#shop" className="primary-button">{t.discover}<ArrowRight/></a>
<div className="hero-note">✳ {t.made}</div>
</div>

</section>



<section className="shop-section section" id="shop">
<div className="section-heading"><span className="eyebrow">{t.collections}</span><h2>{t.collection}</h2><p>{t.intro}</p></div>
<div className="category-row"><div className="category-tabs">
{[{id:'all',label:t.all},...categories.map(c=>({id:c.slug,label:typeof c.name==='string'?c.name:(c.name?.[lang]||c.name?.fr||c.name?.en||c.slug)}))].map(item=><button key={item.id} className={category===item.id?'category active':'category'} onClick={()=>setCategory(item.id)}>{item.label}</button>)}
</div><span>{visible.length} {t.productCount}</span></div>
<div className="product-grid">
{catalogueLoading?<p style={{textAlign:'center',padding:30}}>Chargement...</p>:visible.length===0?<p style={{textAlign:'center',padding:30}}>{t.emptyCatalogue}</p>:visible.map(p=><article className="product-card" key={p.id} onClick={()=>{void trackEvent('product_view',{productId:p.id,language:lang})}}>
<div className="product-art">{p.image&&<img src={p.image} alt={p.name} style={{width:'100%',height:'100%',objectFit:'cover',position:'absolute',inset:0}}/>}<button className={favorites.includes(p.id)?'favorite favorited':'favorite'} onClick={()=>setFavorites(old=>old.includes(p.id)?old.filter(x=>x!==p.id):[...old,p.id])}><Heart fill={favorites.includes(p.id)?'currentColor':'none'}/></button></div>
<div className="product-info"><h3>{p.name}</h3><strong>{p.price} MAD</strong></div>
<button className="add-button" onClick={()=>add(p.id)}><Plus/>{t.add}</button>
</article>)}
</div>
</section>




<section className="story-section" id="story">
<div className="story-art"><div className="story-pattern"/><div className="story-circle">{logoUrl ? <img src={logoUrl} alt="Sabil Raphia logo" /> : <span>س</span>}<small>SABIL RAPHIA</small></div><span className="story-caption">TRADITION · PASSION · ARTISANAT</span></div>
<div className="story-content"><span className="eyebrow">{t.about}</span><h2>{t.aboutTitle}</h2><p>{t.aboutText}</p><div className="story-signature">صنع بحب في المغرب</div></div>
</section>

<section className="values-section section"><div className="section-heading"><span className="eyebrow">{t.values}</span><h2>{t.collection}</h2></div>
<div className="values-grid"><div className="value-card"><HandHeart/><h3>{t.hand}</h3></div><div className="value-card"><Flower2/><h3>{t.auth}</h3></div><div className="value-card"><Leaf/><h3>{t.natural}</h3></div></div>
</section>
</main>

<footer id="contact"><div className="footer-main"><div className="brand-name">{logoUrl&&<img src={logoUrl} alt="Sabil Raphia" style={{width:64,height:64,objectFit:"contain",display:"block",marginBottom:12}}/>}SABIL <b>RAPHIA</b><small>ARTISANAT MAROCAIN</small><p>{t.footer}</p></div><div><h3>{t.newsletter}</h3><div className="footer-links"><a href={INSTAGRAM} target="_blank" rel="noreferrer"><Camera/> Instagram</a>{/^\d{9,15}$/.test(whatsapp.replace(/\D/g,'')) &&
<a href={`https://wa.me/${whatsapp.replace(/\D/g,'')}`}
target="_blank" rel="noreferrer"><MessageCircle/> WhatsApp</a>}</div></div></div><div className="footer-bottom">© {CURRENT_YEAR} SABIL RAPHIA · MARRAKECH · MAROC</div></footer>

{cartOpen&&<div className="drawer-overlay" onClick={()=>setCartOpen(false)}><aside className="cart-drawer" onClick={e=>e.stopPropagation()}>
<div className="drawer-heading"><h2>{t.cart} ({count})</h2><button className="icon-button" onClick={()=>setCartOpen(false)}><X/></button></div>
{cart.length===0?<div className="cart-empty"><ShoppingBag/><p>{t.empty}</p><button className="primary-button" onClick={()=>setCartOpen(false)}>{t.close}</button></div>:<>
<div className="cart-items">{cart.map(item=>{const p=products.find(x=>x.id===item.id)!;return <div className="cart-item" key={item.id}><div className="cart-thumb">{p.image && <img src={p.image} alt={p.name} />}</div><div className="cart-item-info"><h3>{p.name}</h3><strong>{p.price} MAD</strong><div className="quantity"><button onClick={()=>quantity(item.id,-1)}><Minus/></button>{item.quantity}<button onClick={()=>quantity(item.id,1)}><Plus/></button></div></div><button className="remove-item" onClick={()=>setCart(old=>old.filter(x=>x.id!==item.id))}><Trash2/></button></div>})}</div>
<div className="cart-summary">
<div className="checkout-fields">
<input value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder={t.customerName} maxLength={100} autoComplete="name" />
<input value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} placeholder={t.customerPhone} type="tel" maxLength={30} autoComplete="tel" />
<input value={customerEmail} onChange={e=>setCustomerEmail(e.target.value)} placeholder={t.customerEmail} type="email" maxLength={254} autoComplete="email" />
<textarea value={deliveryAddress} onChange={e=>setDeliveryAddress(e.target.value)} placeholder={t.deliveryAddress} maxLength={500} rows={2} autoComplete="street-address" />
</div>
{cart.some(item=>item.id.startsWith('demo-'))&&<p className="checkout-error">{t.demoCheckout}</p>}
{checkoutError&&<p className="checkout-error">{checkoutError}</p>}
<div className="cart-total"><span>{t.total}</span><strong>{total} MAD</strong></div>
<button className="whatsapp-button" onClick={order} disabled={submitting||cart.some(item=>item.id.startsWith('demo-'))}>
<MessageCircle/> {submitting?t.savingOrder:t.order}
</button>
</div>
</>}
</aside></div>}
</div>
}
