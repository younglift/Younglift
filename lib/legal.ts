// C4 legal pages: Privacy policy and Terms, English + Lithuanian.
// Operator details live here once. Fill IV_NUMBER from Mano VMI → Individuali veikla → Pažymos.
// Keep these texts true to what the app really does (see docs/ai/AUTH.md). Change them when we add
// payments (Stripe), shipping addresses, analytics or anything else that collects data.

export const LEGAL_UPDATED = { en: '28 December 2026', lt: '2026 m. gruodžio 28 d.' };
export const OPERATOR = {
  name: 'Justinas Zaščižinskas',
  ivNumber: '1509766', // individualios veiklos pažymos nr.; the line is hidden while empty
  city: { en: 'Vilnius, Lithuania', lt: 'Vilnius, Lietuva' },
  email: 'info@makerslift.com',
};

export type Lang = 'en' | 'lt';
export type Section = { h: string; p: (string | string[])[] }; // string[] = bullet list

const who = (l: Lang) => {
  const iv = OPERATOR.ivNumber ? (l === 'en' ? `, individual activity certificate no. ${OPERATOR.ivNumber}` : `, individualios veiklos pažymos nr. ${OPERATOR.ivNumber}`) : (l === 'en' ? ', working under an individual activity certificate' : ', vykdantis individualią veiklą');
  return `${OPERATOR.name}${iv}, ${OPERATOR.city[l]}`;
};

export function privacy(l: Lang): { title: string; lead: string; sections: Section[] } {
  if (l === 'lt') return {
    title: 'Privatumo politika',
    lead: 'Trumpai: renkame tik tai, ko reikia, kad galėtum prisijungti ir naudotis Uplift. Neparduodame tavo duomenų ir nerodome reklamos.',
    sections: [
      { h: 'Kas mes', p: [`Uplift (upliftmakers.com) valdo ${who('lt')}. Esame tavo asmens duomenų valdytojas. Klausimai: ${OPERATOR.email}.`] },
      { h: 'Ką renkame', p: [[
        'El. pašto adresą, kai prisijungi su kodu arba per Google.',
        'Vardą, jei jį nurodai, ir ar nori gauti žinią apie naujus kūrinius.',
        'Iš Google: vardą, el. paštą ir profilio nuotrauką. Slaptažodžio negauname.',
        'Techninius duomenis: IP adresą, naršyklės tipą ir prisijungimo laiką. Jų reikia saugumui ir klaidoms taisyti.',
        'Kai esi prisijungęs: ką išsaugai ir seki, lentas, krepšelį, pomėgius, nustatymus, profilio nuotrauką ir pristatymo adresą, jei jį įvedi. Šie duomenys saugomi tavo paskyroje, kad matytum juos visuose įrenginiuose.',
        'Jei atidarai parduotuvę: parduotuvės pavadinimą, miestą, aprašymą, nuorodą, nuotraukas ir kūrinius, kuriuos įkeli.',
        'Žinutes kūrėjams kol kas laikome tik tavo naršyklėje.',
      ]] },
      { h: 'Kam naudojame', p: [[
        'Kad galėtum prisijungti ir naudotis paskyra (sutarties vykdymas).',
        'Kad išsiųstume prisijungimo kodą ir svarbius pranešimus apie paskyrą (sutarties vykdymas).',
        'Žinioms apie naujus kūrinius, tik jei pats tai pažymėjai (sutikimas, kurį gali bet kada atšaukti).',
        'Saugumui ir piktnaudžiavimo prevencijai (teisėtas interesas).',
      ]] },
      { h: 'Slapukai ir naršyklės atmintis', p: ['Naudojame tik būtinus slapukus, kurie palaiko tavo prisijungimą, ir naršyklės atmintį (localStorage): kol nesi prisijungęs, joje laikomi išsaugoti kūriniai ir krepšelis, o žinutės laikomos joje visada. Analitikos ir reklamos slapukų nenaudojame, todėl sutikimo lango nerodome.'] },
      { h: 'Kas padeda mums tvarkyti duomenis', p: ['Duomenis tvarko tik paslaugų teikėjai, be kurių svetainė neveiktų. Su kiekvienu iš jų sudarytos duomenų tvarkymo sutartys:', [
        'Supabase – paskyros, prisijungimas, paskyros duomenys ir parduotuvių nuotraukos.',
        'Vercel – svetainės talpinimas.',
        'Resend – el. laiškų siuntimas.',
        'Google – prisijungimas per Google, jei jį pasirenki.',
      ], 'Kai kurie iš jų tvarko duomenis ir už ES ribų, pavyzdžiui JAV. Tada taikomos ES standartinės sutarčių sąlygos arba ES ir JAV duomenų privatumo sistema.'] },
      { h: 'Kiek laiko saugome', p: ['Kol turi paskyrą. Jei paprašai ją ištrinti, duomenis ištriname per 30 dienų. Techniniai žurnalai saugomi trumpiau, paprastai iki 30 dienų.'] },
      { h: 'Tavo teisės', p: ['Gali gauti savo duomenų kopiją, juos pataisyti, ištrinti, apriboti jų tvarkymą, prieštarauti tvarkymui ir atšaukti sutikimą. Parašyk mums adresu ' + OPERATOR.email + ', atsakysime per 30 dienų. Jei manai, kad duomenis tvarkome netinkamai, gali kreiptis į Valstybinę duomenų apsaugos inspekciją (vdai.lrv.lt).'] },
      { h: 'Amžius', p: ['Uplift skirtas 14 metų ir vyresniems asmenims. Pirkti gali tik pilnamečiai arba asmenys su tėvų leidimu.'] },
      { h: 'Pakeitimai', p: ['Kai pradėsime priimti mokėjimus ir pristatymo adresus, šią politiką atnaujinsime. Apie esminius pakeitimus pranešime el. paštu arba svetainėje.'] },
    ],
  };
  return {
    title: 'Privacy policy',
    lead: 'In short: we collect only what you need to sign in and use Uplift. We don’t sell your data and we don’t show ads.',
    sections: [
      { h: 'Who we are', p: [`Uplift (upliftmakers.com) is run by ${who('en')}. We are the controller of your personal data. Questions: ${OPERATOR.email}.`] },
      { h: 'What we collect', p: [[
        'Your email address, when you sign in with a code or with Google.',
        'Your first name if you give it, and whether you want to hear about new pieces.',
        'From Google: your name, email and profile picture. We never get your password.',
        'Technical data: IP address, browser type and sign-in time, for security and fixing errors.',
        'When you are signed in: what you save and follow, your boards, bag, taste, settings, profile picture and delivery address if you enter one. This is kept in your account so you see it on every device.',
        'If you open a shop: its name, city, description, link, photos and the pieces you upload.',
        'Messages to makers stay only in your browser for now.',
      ]] },
      { h: 'Why we use it', p: [[
        'To let you sign in and use your account (performing our contract with you).',
        'To send your sign-in code and important account messages (contract).',
        'To tell you about new pieces, only if you ticked that box (consent, which you can withdraw any time).',
        'To keep Uplift safe and prevent abuse (legitimate interest).',
      ]] },
      { h: 'Cookies and browser storage', p: ['We use only essential cookies that keep you signed in, and browser storage (localStorage): it holds your saved pieces and bag while you are signed out, and your messages. No analytics or advertising cookies, so there is no consent banner.'] },
      { h: 'Who helps us', p: ['Only providers the site can’t work without handle your data, each under a data processing agreement:', [
        'Supabase – accounts, sign-in, account data and shop photos.',
        'Vercel – hosting the website.',
        'Resend – sending emails.',
        'Google – signing in with Google, if you choose it.',
      ], 'Some of them process data outside the EU, for example in the US. In that case EU Standard Contractual Clauses or the EU–US Data Privacy Framework apply.'] },
      { h: 'How long we keep it', p: ['As long as you have an account. If you ask us to delete it, we delete your data within 30 days. Technical logs are kept for a shorter time, usually up to 30 days.'] },
      { h: 'Your rights', p: [`You can get a copy of your data, correct it, delete it, restrict or object to how we use it, and withdraw consent. Write to ${OPERATOR.email} and we’ll reply within 30 days. If you think we handle your data wrongly, you can complain to the Lithuanian State Data Protection Inspectorate (vdai.lrv.lt).`] },
      { h: 'Age', p: ['Uplift is for people aged 14 and over. To buy, you must be 18 or have a parent’s permission.'] },
      { h: 'Changes', p: ['We will update this policy when we start taking payments and delivery addresses. We’ll tell you about important changes by email or on the site.'] },
    ],
  };
}

export function terms(l: Lang): { title: string; lead: string; sections: Section[] } {
  if (l === 'lt') return {
    title: 'Naudojimosi taisyklės',
    lead: 'Uplift – tai bendruomenė, kurioje rankų darbo kūrėjai parduoda tai, ką sukūrė patys. Šios taisyklės galioja visiems, kurie naudojasi upliftmakers.com.',
    sections: [
      { h: 'Kas valdo Uplift', p: [`Uplift valdo ${who('lt')}. Kontaktai: ${OPERATOR.email}.`] },
      { h: 'Paskyra', p: [[
        'Prisijungi su el. pašto kodu arba per Google. Slaptažodžio nereikia.',
        'Viena paskyra tinka ir pirkti, ir parduoti.',
        'Atsakai už tai, kas daroma su tavo paskyra. Niekam neduok prisijungimo kodo. Mes jo niekada neprašysime.',
        'Paskyrą gali ištrinti bet kada: parašyk mums.',
      ]] },
      { h: 'Uplift dabar', p: ['Uplift yra ankstyvame etape. Kai kurios funkcijos, pavyzdžiui mokėjimai, dar neveikia, o rodomi kūriniai gali būti pavyzdiniai. Kol mokėjimai neįjungti, pirkimo sutartys nesudaromos.'] },
      { h: 'Kūrėjai', p: [[
        'Parduodi tik tai, ką pagaminai pats. Perpardavimas ir masinė gamyba neleidžiami.',
        'Kiekvieną kūrėjo paraišką peržiūrime rankiniu būdu ir galime jos nepriimti.',
        'Atsakai už savo kūrinių aprašymus, nuotraukas, kainas, pristatymą ir mokesčius.',
        'Jei parduodi kaip verslininkas, pirkėjams taikomos visos vartotojų teisės.',
      ]] },
      { h: 'Pirkėjai', p: ['Kai mokėjimai bus įjungti, pirkimo sutartį sudarysi tiesiogiai su kūrėju. Uplift bus platforma, kuri jus sujungia ir padeda atsiskaityti. Prieš įjungdami mokėjimus, papildysime šias taisykles grąžinimo, pristatymo ir mokesčių sąlygomis.'] },
      { h: 'Ko negalima', p: [[
        'Įkelti svetimų nuotraukų ar kūrinių, pažeisti autorių teises.',
        'Parduoti draudžiamas, pavojingas ar padirbtas prekes.',
        'Apgaudinėti, įžeidinėti, persekioti kitus ar siųsti šlamštą.',
        'Bandyti apeiti Uplift arba trikdyti jo veikimą.',
      ], 'Už pažeidimus galime pašalinti turinį arba užblokuoti paskyrą.'] },
      { h: 'Turinys', p: ['Tai, ką įkeli, lieka tavo. Leidi mums tai rodyti Uplift svetainėje ir naudoti Uplift reklamai, nurodant tave kaip autorių. Ištrynus turinį, šis leidimas baigiasi.'] },
      { h: 'Atsakomybė', p: ['Stengiamės, kad Uplift veiktų gerai, bet negalime pažadėti, kad jis veiks visada ir be klaidų. Neatsakome už kūrėjų ir pirkėjų tarpusavio sandorius, išskyrus atvejus, kai to reikalauja įstatymas. Tavo, kaip vartotojo, teisių šios taisyklės neriboja.'] },
      { h: 'Ginčai', p: [`Pirmiausia parašyk mums adresu ${OPERATOR.email}. Jei nesusitarsime, vartotojai gali kreiptis į Valstybinę vartotojų teisių apsaugos tarnybą (vvtat.lt). Taikoma Lietuvos Respublikos teisė.`] },
      { h: 'Pakeitimai', p: ['Taisykles galime keisti. Apie esminius pakeitimus pranešime iš anksto.'] },
    ],
  };
  return {
    title: 'Terms',
    lead: 'Uplift is a community where handmade makers sell what they make themselves. These terms apply to everyone who uses upliftmakers.com.',
    sections: [
      { h: 'Who runs Uplift', p: [`Uplift is run by ${who('en')}. Contact: ${OPERATOR.email}.`] },
      { h: 'Your account', p: [[
        'You sign in with an email code or with Google. No password.',
        'One account works for both buying and selling.',
        'You’re responsible for what happens in your account. Never share your sign-in code: we will never ask for it.',
        'You can delete your account any time: just write to us.',
      ]] },
      { h: 'Uplift today', p: ['Uplift is at an early stage. Some features, like payments, are not live yet, and the pieces shown may be examples. While payments are off, no purchase contracts are made.'] },
      { h: 'Makers', p: [[
        'You sell only what you made yourself. No reselling and no mass-produced goods.',
        'We review every maker application by hand and may decline it.',
        'You’re responsible for your descriptions, photos, prices, delivery and taxes.',
        'If you sell as a business, buyers have full consumer rights.',
      ]] },
      { h: 'Buyers', p: ['Once payments are live, you’ll buy directly from the maker. Uplift is the platform that connects you and helps you pay. Before payments go live, we’ll add returns, delivery and fee terms here.'] },
      { h: 'Not allowed', p: [[
        'Uploading other people’s photos or work, or breaking copyright.',
        'Selling banned, dangerous or fake goods.',
        'Scams, insults, harassment or spam.',
        'Trying to get around Uplift or disrupt it.',
      ], 'If someone breaks these rules, we may remove content or block the account.'] },
      { h: 'Your content', p: ['What you upload stays yours. You let us show it on Uplift and use it to promote Uplift, with credit to you. When you delete it, that permission ends.'] },
      { h: 'Liability', p: ['We work hard to keep Uplift running well, but we can’t promise it will always work without errors. We’re not responsible for deals between makers and buyers, except where the law says otherwise. Nothing here limits your rights as a consumer.'] },
      { h: 'Disputes', p: [`First write to us at ${OPERATOR.email}. If we can’t sort it out, consumers can turn to the Lithuanian State Consumer Rights Protection Authority (vvtat.lt). Lithuanian law applies.`] },
      { h: 'Changes', p: ['We may change these terms. We’ll tell you about important changes in advance.'] },
    ],
  };
}

/** /about (site audit 2026-12-23: no page said who runs Uplift, who can sell, what it costs, where it ships). Keep it true. */
export function about(l: Lang): { title: string; lead: string; sections: Section[] } {
  if (l === 'lt') return {
    title: 'Apie Uplift',
    lead: 'Uplift – bendruomenė, kurioje rankų darbo kūrėjai parduoda tai, ką sukūrė patys: papuošalus, keramiką, nertus daiktus, grafiką ir daugiau. Perki tiesiai iš žmogaus, kuris tai pagamino.',
    sections: [
      { h: 'Kas valdo Uplift', p: [`Uplift valdo ${who('lt')}. Kontaktai: ${OPERATOR.email}.`] },
      { h: 'Kas gali parduoti', p: [[
        'Tik tie, kurie kūrinius gamina patys, rankomis.',
        'Parduotuvę atidarai per 2 minutes: nuotrauka, keli žodžiai apie save ir 3 kūriniai.',
        'Kiekvieną parduotuvę peržiūrime ir atsakome per 3 dienas.',
      ]] },
      { h: 'Kiek kainuoja', p: ['Kūrėjai Uplift mokesčio nemoka. Pirmus 6 mėnesius Uplift už kūrėją apmoka ir kortelės mokėjimo mokestį (Stripe). Kiek prie kainos sumoka pirkėjas, paskelbsime čia prieš įjungdami mokėjimus.'] },
      { h: 'Kur', p: ['Kūrėjai yra Baltijos šalyse ir netoliese: Lietuvoje, Latvijoje, Estijoje, Lenkijoje ir Vokietijoje. Kainos nurodomos eurais.'] },
      { h: 'Pristatymas ir grąžinimas', p: ['Kiekvienas kūrėjas siunčia savo kūrinius pats, išsiuntimo laikas parašytas prie kiekvieno kūrinio. Mokėjimai dar neįjungti. Prieš juos įjungdami čia aprašysime pristatymą, grąžinimą ir 14 dienų teisę atsisakyti pirkimo.'] },
      { h: 'Pavyzdinės parduotuvės', p: ['Kol kas matai keturias pavyzdines parduotuves, pažymėtas „Example shop“. Jos skirtos išbandyti svetainę ir bus pakeistos tikrais kūrėjais.'] },
    ],
  };
  return {
    title: 'About Uplift',
    lead: 'Uplift is a community where handmade makers sell what they make themselves: jewellery, ceramics, crochet, prints and more. You buy straight from the person who made it.',
    sections: [
      { h: 'Who runs Uplift', p: [`Uplift is run by ${who('en')}. Contact: ${OPERATOR.email}.`] },
      { h: 'Who can sell', p: [[
        'Only people who make their pieces themselves, by hand.',
        'Opening a shop takes 2 minutes: a photo, a few words about you and 3 pieces.',
        'We look at every shop and reply within 3 days.',
      ]] },
      { h: 'What it costs', p: ['Makers pay no Uplift fee. For a maker’s first 6 months Uplift also covers the card payment fee (Stripe). What buyers pay on top of the price will be published here before payments open.'] },
      { h: 'Where', p: ['Makers are based in the Baltics and nearby: Lithuania, Latvia, Estonia, Poland and Germany. Prices are in euros.'] },
      { h: 'Shipping and returns', p: ['Each maker ships her own pieces, and every piece shows when it ships. Payments are not open yet. Before they open, this page will describe delivery, returns and the 14-day right to withdraw.'] },
      { h: 'Example shops', p: ['For now you see four example shops, marked “Example shop”. They are there so you can try the site, and real makers will replace them.'] },
    ],
  };
}
