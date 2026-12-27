import { Images, Files, Scissors, Shrink, Scaling, FileImage, Layers, ListChecks, Sparkles, CreditCard, Lock, Unlock } from 'lucide-react'
export const tools = [
 {id:'photos', title:'फ़ोटो से पीडीएफ़ बनाएँ', short:'फ़ोटो से पीडीएफ़', desc:'एक या कई फ़ोटो को एक पीडीएफ़ फ़ाइल में बदलें।', group:'फ़ोटो', color:'green', icon:Images},
 {id:'merge', title:'पीडीएफ़ जोड़ें', short:'पीडीएफ़ जोड़ें', desc:'अलग-अलग पीडीएफ़ को क्रम से एक फ़ाइल में जोड़ें।', group:'पीडीएफ़', color:'blue', icon:Files},
 {id:'split', title:'पीडीएफ़ बाँटें', short:'पीडीएफ़ बाँटें', desc:'अपनी पसंद के पन्नों की अलग-अलग पीडीएफ़ बनाएँ।', group:'पीडीएफ़', color:'peach', icon:Scissors},
 {id:'compress', title:'पीडीएफ़ का आकार घटाएँ', short:'पीडीएफ़ का आकार घटाएँ', desc:'भेजने या फ़ॉर्म में लगाने के लिए पीडीएफ़ हल्की करें।', group:'पीडीएफ़', color:'purple', icon:Shrink},
 {id:'resize', title:'फ़ोटो का आकार बदलें', short:'फ़ोटो का आकार बदलें', desc:'फ़ॉर्म के हिसाब से फ़ोटो के केबी या पिक्सेल बदलें।', group:'फ़ोटो', color:'gold', icon:Scaling},
 {id:'bgremove', title:'बैकग्राउंड हटाएँ / बदलें', short:'बैकग्राउंड बदलें', desc:'पासपोर्ट फ़ोटो का बैकग्राउंड सफ़ेद, नीला या पारदर्शी करें।', group:'फ़ोटो', color:'peach', icon:Sparkles},
 {id:'idcard', title:'पहचान पत्र एक पन्ने पर', short:'आधार / पैन कार्ड', desc:'आगे और पीछे की फ़ोटो को एक A4 पन्ने की पीडीएफ़ में लगाएँ।', group:'फ़ोटो', color:'green', icon:CreditCard},
 {id:'protect', title:'पीडीएफ़ पर पासवर्ड लगाएँ', short:'पासवर्ड लगाएँ', desc:'सुरक्षा के लिए पीडीएफ़ फ़ाइल को पासवर्ड से लॉक करें।', group:'पीडीएफ़', color:'gold', icon:Lock},
 {id:'unlock', title:'पीडीएफ़ का पासवर्ड हटाएँ', short:'पासवर्ड हटाएँ', desc:'सही पासवर्ड डालकर बिना पासवर्ड वाली पीडीएफ़ बनाएँ।', group:'पीडीएफ़', color:'purple', icon:Unlock},
 {id:'export', title:'पीडीएफ़ से फ़ोटो निकालें', short:'पन्नों की फ़ोटो', desc:'चुने हुए पन्नों को जेपीईजी या पीएनजी फ़ोटो में बदलें।', group:'पीडीएफ़', color:'blue', icon:FileImage},
 {id:'extract', title:'पीडीएफ़ के पन्ने चुनें', short:'पन्ने चुनें', desc:'केवल ज़रूरी पन्ने लेकर एक नई पीडीएफ़ बनाएँ।', group:'पीडीएफ़', color:'green', icon:ListChecks},
 {id:'organize', title:'पन्ने व्यवस्थित करें', short:'पन्ने व्यवस्थित करें', desc:'पन्नों को घुमाएँ, उनका क्रम बदलें या उन्हें हटाएँ।', group:'पीडीएफ़', color:'purple', icon:Layers}
] as const
export type Tool = typeof tools[number]
export type ToolId = Tool['id']
export const steps=['फ़ाइल चुनें','सेटिंग चुनें','जाँच करें','फ़ाइल तैयार है']
export const discard='यह काम छोड़ने पर यहाँ चुनी गई फ़ाइलें और सेटिंग हट जाएँगी। क्या आप आगे बढ़ना चाहते हैं?'
export const privacy='आपकी फ़ाइलें इसी डिवाइस पर खुलती और बदलती हैं। साझा करने पर ही चुने हुए ऐप को फ़ाइल मिलती है।'
export const guide=['अपना काम चुनें और फ़ोन से फ़ोटो या पीडीएफ़ खोलें।','ज़रूरत के हिसाब से पन्नों का क्रम, आकार या गुणवत्ता चुनें।','बनी हुई फ़ाइल खोलकर देखें। बदलाव के लिए पिछले चरण पर जाएँ।','डाउनलोड करें या अपने चुने हुए ऐप से साझा करें।']
