/* Marathi dish and portion names for the dashboard (copied from the billing app's translations.js).
   Names typed in the billing app's menu (Marathi name field) are registered at start-up and win. */

export const ITEM_NAME_MR = {
    'Dabeli': 'दाबेली',
    'Pavbhaji': 'पावभाजी',
    'Extra Pav': 'एक्स्ट्रा पाव',
    'Only Bhaji': 'फक्त भाजी',
    'Special Pavbhaji': 'स्पेशल पावभाजी',
    'Kolhapuri Pavbhaji': 'कोल्हापुरी पावभाजी',
    'Masala Pav': 'मसाला पाव',
    'Fakt Pav': 'फक्त पाव',
    'Manchurian': 'मंचुरियन',
    'Crispy Veg': 'क्रिस्पी व्हेज',
    'Tadka Manchuri': 'तडका मंचुरी',
    'Veg 65/Chilli': 'व्हेज ६५ / चिली',
    'Gravy Manchuri': 'ग्रेव्ही मंचुरी',
    'Sukka Manchuri': 'सुक्का मंचुरी',
    'Rice': 'राईस',
    'Triple Rice': 'ट्रिपल राईस',
    'Singapur Rice': 'सिंगापूर राईस',
    'Hongkong Rice': 'हाँगकाँग राईस',
    'Combination': 'कॉम्बिनेशन',
    'Noodles': 'नूडल्स',
    'Triple Noodles': 'ट्रिपल नूडल्स',
    'Singapur Noodles': 'सिंगापूर नूडल्स',
    'Hongkong Noodles': 'हाँगकाँग नूडल्स',
    'Paneer Manchuri': 'पनीर मंचुरी',
    'Paneer Chilli': 'पनीर चिली',
    'Paneer 65': 'पनीर ६५',
    'Paneer Tadka': 'पनीर तडका',
    'Paneer Rice': 'पनीर राईस',
    'Paneer Noodles': 'पनीर नूडल्स',
    'Paneer Triple': 'पनीर ट्रिपल',
    'Paneer Singapur': 'पनीर सिंगापूर',
    'Paneer Hongkong': 'पनीर हाँगकाँग',
    'Paneer Singapur Triple': 'पनीर सिंगापूर ट्रिपल',
    'Soup': 'सूप',
    'French Fries': 'फ्रेंच फ्राईज',
    'Paneer Soup': 'पनीर सूप',
    'Tomato Soup': 'टोमॅटो सूप',
    'Chinese Bhel': 'चायनीज भेळ',
    'Jain Charges': 'जैन चार्जेस',
    'Ex Fried Noodles': 'एक्स्ट्रा फ्राईड नूडल्स',
    'Water Bottle': 'पाण्याची बाटली',
    'Cold Drinks': 'कोल्ड ड्रिंक्स',
    'Ice-cream': 'आईस्क्रीम',
};

export const PORTION_MR = {
    'Single': 'सिंगल',
    'Double': 'डबल',
    'Full': 'फुल',
    'Half': 'हाफ',
    'Plate': 'प्लेट',
    'Extra': 'एक्स्ट्रा',
    'Jodi': 'जोडी',
    'pav': 'पाव',
};

// Marathi names typed into the menu manager (menu_items.name_mr) are registered here
// when the menu loads, so bills/receipts (which only store the English name) can show them.
const DYNAMIC_NAME_MR = {};
export function registerItemNamesMr(items) {
    (items || []).forEach(i => { if (i.nameMr) DYNAMIC_NAME_MR[i.name] = i.nameMr; });
}

export function translateItemName(name, lang) {
    if (lang !== 'mr') return name;
    return DYNAMIC_NAME_MR[name] || ITEM_NAME_MR[name] || name;
}

export function translatePortion(portion, lang) {
    if (lang !== 'mr') return portion;
    return PORTION_MR[portion] || portion;
}