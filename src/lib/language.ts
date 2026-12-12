import i18next from 'i18next';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const strings = {
  Home: ['முகப்பு','होम'],
  Benefits: ['நன்மைகள்','लाभ'],
  Nutrition: ['ஊட்டச்சத்து','पोषण'],
  'How to Use': ['பயன்படுத்தும் முறை','तैयारी का तरीका'],
  'About Us': ['எங்களைப் பற்றி','हमारे बारे में'],
  'Bulk Orders': ['மொத்த ஆர்டர்கள்','थोक ऑर्डर'],
  'Add to cart': ['கூடையில் சேர்','कार्ट में जोड़ें'],
  'Buy now': ['இப்போது வாங்குங்கள்','अभी खरीदें'],
  'In stock': ['கையிருப்பில் உள்ளது','स्टॉक में'],
  'Nutrition for Everyday Wellness': ['அன்றாட நலனுக்கான ஊட்டச்சத்து','रोज़मर्रा की सेहत के लिए पोषण'],
  'Retail & Bulk Enquiries Welcome': ['சில்லறை மற்றும் மொத்த விற்பனை விசாரணைகளை வரவேற்கிறோம்','खुदरा और थोक पूछताछ का स्वागत है'],
  'Product photography pending': ['தயாரிப்புப் படங்கள் விரைவில்','उत्पाद की तस्वीरें जल्द उपलब्ध होंगी'],
  'Lifestyle photography pending': ['வாழ்க்கைமுறைப் படங்கள் விரைவில்','जीवनशैली की तस्वीरें जल्द उपलब्ध होंगी'],
  'Simple to prepare.': ['எளிதாகத் தயாரிக்கலாம்.','बनाना आसान है।'],
  'Easy to enjoy.': ['எளிதாக ரசிக்கலாம்.','आनंद से पिएँ।'],
  'Product enquiry': ['தயாரிப்பு விசாரணை','उत्पाद संबंधी पूछताछ'],
  'Your cart is empty': ['உங்கள் கூடை காலியாக உள்ளது','आपका कार्ट खाली है'],
  'Checkout & order status': ['பணம் செலுத்துதல் மற்றும் ஆர்டர் நிலை','चेकआउट और ऑर्डर की स्थिति'],
  'Choose a pack': ['ஒரு பேக்கைத் தேர்ந்தெடுக்கவும்','पैक चुनें'],
  'Out of stock': ['கையிருப்பில் இல்லை','स्टॉक में नहीं'],
  'Decrease quantity': ['எண்ணிக்கையைக் குறைக்கவும்','मात्रा घटाएँ'],
  'Increase quantity': ['எண்ணிக்கையை அதிகரிக்கவும்','मात्रा बढ़ाएँ'],

  'Price on request': ['விலையை விசாரிக்கவும்','कीमत पूछें'],
  Pack: ['பேக்','पैक'],
  Quantity: ['எண்ணிக்கை','मात्रा'],
  'Your cart': ['உங்கள் கூடை','आपका कार्ट'],
  'Full name': ['முழுப் பெயர்','पूरा नाम'],
  'Organization name': ['நிறுவனத்தின் பெயர்','संगठन का नाम'],
  'Mobile number': ['கைபேசி எண்','मोबाइल नंबर'],
  'Phone number': ['தொலைபேசி எண்','फ़ोन नंबर'],
  'Email address': ['மின்னஞ்சல் முகவரி','ईमेल पता'],
  'House or flat number': ['வீடு அல்லது அடுக்கக எண்','मकान या फ़्लैट नंबर'],
  'Street address': ['தெரு முகவரி','सड़क का पता'],
  Area: ['பகுதி','क्षेत्र'],
  City: ['நகரம்','शहर'],
  State: ['மாநிலம்','राज्य'],
  Country: ['நாடு','देश'],
  'PIN code': ['அஞ்சல் குறியீடு','पिन कोड'],
  'City and state': ['நகரம் மற்றும் மாநிலம்','शहर और राज्य'],
  'Expected quantity': ['எதிர்பார்க்கும் அளவு','अपेक्षित मात्रा'],
  'Additional requirements': ['கூடுதல் தேவைகள்','अतिरिक्त आवश्यकताएँ'],
  'Order notes': ['ஆர்டர் குறிப்புகள்','ऑर्डर नोट्स'],
  'Discount code': ['தள்ளுபடிக் குறியீடு','छूट कोड'],
  'Send enquiry': ['விசாரணையை அனுப்பவும்','पूछताछ भेजें'],
  'Thank you for reaching out.': ['எங்களைத் தொடர்புகொண்டதற்கு நன்றி.','संपर्क करने के लिए धन्यवाद।'],
  'Review order': ['ஆர்டரைச் சரிபார்க்கவும்','ऑर्डर की समीक्षा करें'],
  'Pay securely with Razorpay': ['Razorpay மூலம் பாதுகாப்பாகப் பணம் செலுத்துங்கள்','Razorpay से सुरक्षित भुगतान करें'],
  'Track your latest order': ['சமீபத்திய ஆர்டரைக் கண்காணிக்கவும்','अपना नवीनतम ऑर्डर ट्रैक करें'],
  'Delivery is unavailable for this address.': ['இந்த முகவரிக்கு விநியோகம் இல்லை.','इस पते पर डिलीवरी उपलब्ध नहीं है।'],
} as const;
const builtIn = (index: 0 | 1) => Object.fromEntries(Object.entries(strings).map(([key, value]) => [key, value[index]]));
void i18next.init({
  lng: 'en', fallbackLng: 'en', keySeparator: false, nsSeparator: false, interpolation: { escapeValue: false },
  resources: { en: { translation: {} }, ta: { translation: builtIn(0) }, hi: { translation: builtIn(1) } },
});

export function useStoreTranslation(language: string) {
  const [published, setPublished] = useState<{ language_code: string; content_key: string; content_value: string }[]>([]);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.from('translations').select('language_code,content_key,content_value').eq('review_status', 'published')
      .then(({ data }) => { if (active) setPublished(data ?? []); });
    return () => { active = false; };
  }, []);
  const approved = published.filter((entry) => entry.language_code === language);
  const t = (english: string) => approved.find((entry) => entry.content_key === english)?.content_value
    ?? i18next.t(english, { lng: language, defaultValue: english });
  return { t, languages: new Set(published.map((entry) => entry.language_code)) };
}

