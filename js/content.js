/* GTArge - inhoud: originele personages, dialogen, missies, grappen, winkels */
(function () {
  'use strict';
  const GT = window.GT;

  /* ---------- cast (allemaal verzonnen personages) ---------- */
  const C = (GT.CAST = {
    ketser: { name: 'Ketser', look: { skin: '#b8825a', hair: '#1a1410', style: 'hood', shirt: '#1c1c24', pants: '#22304a', shoes: '#f0f0f0', acc: ['chain'] }, port: { skin: '#b8825a', hair: '#1a1410', style: 'hood', shirt: '#1c1c24', acc: ['chain'], bg: '#7aa0b8', brows: 'flat', mouth: 'flat' } },
    mama: { name: 'Mama Ketser', look: { skin: '#e8c4a0', hair: '#a8a8a8', style: 'bun', shirt: '#e87aa0', pants: '#6a5a8a', acc: ['glasses', 'apron'] }, port: { skin: '#e8c4a0', hair: '#a8a8a8', style: 'bun', shirt: '#e87aa0', acc: ['glasses', 'apron'], mouth: 'smile', bg: '#e8c8a8', brows: 'happy' } },
    dolf: { name: 'Dikke Dolf', look: { skin: '#e8b898', hair: '#4a3a2a', style: 'bald', shirt: '#f4f0e8', pants: '#3a3a44', fat: 2, acc: ['paperhat', 'stache', 'apron'] }, port: { skin: '#e8b898', hair: '#4a3a2a', style: 'bald', shirt: '#f4f0e8', fat: 1, acc: ['paperhat', 'stache'], mouth: 'grin', bg: '#e8d078', brows: 'happy' } },
    gerrie: { name: 'Gerrie Gordijn', look: { skin: '#e8c4a8', hair: '#8a8a8a', style: 'comb', shirt: '#8a7a5a', pants: '#5a5a4a', acc: ['glasses'] }, port: { skin: '#e8c4a8', hair: '#8a8a8a', style: 'comb', shirt: '#8a7a5a', acc: ['glasses'], mouth: 'frown', brows: 'angry', bg: '#b8c8a8' } },
    rudi: { name: 'Rudi Raaf', look: { skin: '#ead0b4', hair: '#101018', style: 'wild', shirt: '#14141c', pants: '#14141c', acc: ['bow'] }, port: { skin: '#ead0b4', hair: '#101018', style: 'wild', shirt: '#14141c', acc: ['bow'], mouth: 'grin', brows: 'raised', bg: '#a8a0c8' } },
    bitterbal: { name: 'Big Bitterbal', look: { skin: '#a8703e', hair: '#111', style: 'beanie', cap: '#3a3a44', shirt: '#d8a020', pants: '#222', acc: ['shades', 'chain', 'grill'], fat: 1 }, port: { skin: '#a8703e', hair: '#111', style: 'beanie', cap: '#3a3a44', shirt: '#d8a020', acc: ['shades', 'chain', 'grill'], mouth: 'grin', bg: '#c8a050' } },
    vanbeek: { name: 'Agent Van Beek', look: { skin: '#e8c4a0', hair: '#4a3a2a', style: 'short', shirt: '#2a4a9a', pants: '#1a2240', acc: ['cap', 'badge', 'stache'] }, port: { skin: '#e8c4a0', hair: '#4a3a2a', style: 'short', shirt: '#2a4a9a', acc: ['cap', 'stache'], mouth: 'flat', brows: 'angry', bg: '#8a98c0' } },
    piet: { name: 'Piet Pistache', look: { skin: '#e8b898', hair: '#5a3a1a', style: 'short', shirt: '#f4f4f4', pants: '#5ba4e6', acc: ['icehat', 'stache'] }, port: { skin: '#e8b898', hair: '#5a3a1a', style: 'short', shirt: '#f4f4f4', acc: ['icehat', 'stache'], mouth: 'open', brows: 'raised', bg: '#f8c8d8' } },
    conducteur: { name: 'Conducteur Koos', look: { skin: '#d8a880', hair: '#333', style: 'short', shirt: '#2f5bd8', pants: '#223', acc: ['cap', 'tie'], cap: '#2f5bd8' }, port: { skin: '#d8a880', hair: '#333', style: 'short', shirt: '#2f5bd8', acc: ['cap', 'tie'], cap: '#2f5bd8', mouth: 'smile', bg: '#9ac0e8' } },
    wethouder: { name: 'Wethouder Wanbeleid', look: { skin: '#f0d0b8', hair: '#bbb', style: 'comb', shirt: '#2a2a40', pants: '#2a2a40', acc: ['tie', 'glasses'] }, port: { skin: '#f0d0b8', hair: '#bbb', style: 'comb', shirt: '#2a2a40', acc: ['tie', 'glasses'], mouth: 'smile', brows: 'raised', bg: '#c8b8a0' } },
    karin: { name: 'Kapster Karin', look: { skin: '#e8c4a0', hair: '#d03080', style: 'long', shirt: '#f0e0f0', pants: '#222' }, port: { skin: '#e8c4a0', hair: '#d03080', style: 'long', shirt: '#f0e0f0', mouth: 'smile', bg: '#f0c0e0', brows: 'happy' } },
    piethuis: { name: 'Pieter van Ammu', look: { skin: '#e0b890', hair: '#222', style: 'short', shirt: '#4a4f58', pants: '#222', acc: ['beard'] }, port: { skin: '#e0b890', hair: '#222', style: 'short', shirt: '#4a4f58', acc: ['beard'], bg: '#9aa0a8' } },
    trainer: { name: 'Trainer Tjeerd', look: { skin: '#c89868', hair: '#111', style: 'bald', shirt: '#3a6ad0', pants: '#222', acc: ['shades'] }, port: { skin: '#c89868', hair: '#111', style: 'bald', shirt: '#3a6ad0', acc: ['shades'], mouth: 'grin', bg: '#9ac0e8' } },
    kees: { name: 'Kledingkees', look: { skin: '#e8c4a0', hair: '#7a4a2a', style: 'short', shirt: '#2aa88a', pants: '#222' }, port: { skin: '#e8c4a0', hair: '#7a4a2a', style: 'short', shirt: '#2aa88a', mouth: 'smile', bg: '#a8e0d0' } },
    croupier: { name: 'Croupier Cor', look: { skin: '#e8c4a0', hair: '#222', style: 'comb', shirt: '#f4f4f4', pants: '#111', acc: ['bow', 'stache'] }, port: { skin: '#e8c4a0', hair: '#222', style: 'comb', shirt: '#f4f4f4', acc: ['bow', 'stache'], mouth: 'smile', brows: 'raised', bg: '#8a3a5a' } },
    spuiter: { name: 'Spuiter Sjaak', look: { skin: '#d8a880', hair: '#555', style: 'short', shirt: '#e07a2a', pants: '#333', acc: ['cap'], cap: '#e07a2a' }, port: { skin: '#d8a880', hair: '#555', style: 'short', shirt: '#e07a2a', acc: ['cap'], cap: '#e07a2a', mouth: 'smile', bg: '#e8c898' } },
  });
  GT.portraitFor = (id) => GT.spr.portraitURL(C[id].port);

  /* willekeurige voorbijgangers */
  const SKINS = ['#e8c4a0', '#e0ac82', '#c68a5a', '#a8703e', '#8a5a34', '#f0d0b8'];
  const HAIRS = ['#2a1c14', '#4a3a2a', '#7a4a2a', '#a8a8a8', '#d8b868', '#111', '#8a3a2a'];
  const SHIRTS = ['#d94f3a', '#3a7bd5', '#e8c33a', '#4aa86b', '#e8e8e8', '#9b59b6', '#f0884a', '#2aa8b8', '#e87aa0', '#555'];
  const PANTS = ['#2a4a8a', '#3a3a44', '#6a5a3a', '#222', '#5a7a9a', '#7a3a3a'];
  const STYLES = ['short', 'short', 'afro', 'long', 'bald', 'bun', 'wild', 'comb'];
  GT.randomLook = function () {
    const p = GT.pick, acc = [];
    if (Math.random() < 0.15) acc.push('glasses');
    if (Math.random() < 0.12) acc.push('strawhat');
    if (Math.random() < 0.1) acc.push('shades');
    return { skin: p(SKINS), hair: p(HAIRS), style: p(STYLES), shirt: p(SHIRTS), pants: p(PANTS), shoes: p(['#eee', '#333', '#8a5a30']), acc, fat: Math.random() < 0.2 ? 1 : 0, long: Math.random() > 0.3 };
  };
  GT.LOOKS = {
    cop: { skin: '#e8c4a0', hair: '#333', style: 'short', shirt: '#2a4a9a', pants: '#1a2240', shoes: '#111', acc: ['cap', 'badge'] },
    me: { skin: '#d8a880', hair: '#222', style: 'short', shirt: '#2a3a52', pants: '#1a2230', shoes: '#111', acc: ['cap', 'stripe'], cap: '#1a2230' },
    thug: { skin: '#e0ac82', hair: '#222', style: 'beanie', cap: '#4a3a3a', shirt: '#7a2a2a', pants: '#2a2a2a', shoes: '#ddd', acc: ['chain'] },
    security: { skin: '#d0a078', hair: '#111', style: 'short', shirt: '#14141c', pants: '#14141c', shoes: '#111', acc: ['shades', 'tie'] },
  };

  /* ---------- teksten en grappen ---------- */
  GT.TXT = {
    barkHit: ['Hé! Kijk uit je doppen!', 'Ik heb net m\'n AOW!', 'Dat zeg ik tegen je moeder!', 'Mijn knie!', 'Ik bel de gemeente!', 'Wat een Ketser...', 'Ik betaal gewoon belasting!'],
    barkFlee: ['AAAH!', 'HELP!', 'Niet m\'n kapsalon!', 'Politie!!', 'Ik ben maar de buurman!', 'MAMAAA!'],
    barkIdle: ['Mooi weertje, hè?', 'Weer zo\'n fietsenstalling vol...', 'Mijn man repareert de wifi bij de buurvrouw.', 'Ik zei: geen mayo op een kroket!', 'Is dit nou Kets of Tilly?', 'Het wordt vroeg donker.', 'Vroeger was alles beter, behalve de hypotheek.', 'Heb jij die frikandel ook zo\'n honger?', 'Ik ben single, maar mijn kat vindt dat ik te veel in de weg zit.', 'Zeg, is dit je eigen auto?', 'Mijn buurman heeft een gloednieuwe hottub. Verdacht.'],
    barkCop: ['Stop in naam der wet!', 'U staat onder arrest!', 'Handen waar ik ze kan zien!', 'Ik heb hier een formulier voor!'],
    barkCarjack: ['Hé! Mijn auto! Ik moet naar de Gamma!', 'Dief! Ik heb er net nog gras uitgehaald!', 'Mijn stoelverwarming!'],
    wasted: ['Je lag zo lekker. Opstaan hoeft niet.', 'Kapot. Zoals mijn rug op maandag.', 'Het ziekenhuis stuurt de rekening. Met eigen risico.', 'Net als Brabant in februari: volledig uitgeput.'],
    busted: ['Je hebt het recht te zwijgen. En te frituren.', 'Agent Van Beek: "Dit stond niet in mijn jaarplan."', 'Je mag één telefoontje. Het wordt Mama.', 'De cel ruikt naar kapsalon. Dat is geen toeval.'],
    tips: ['Tip: een kapsalon geeft meer HP dan een salade. Wetenschappelijk bewezen.', 'Tip: eet je te veel frikandellen, dan haal je geen bus meer. Dat geldt ook voor je moeder.', 'Tip: de politie houdt van donuts. In Nederland houden ze van kaassoufflé.', 'Tip: de gym maakt je sterker, de frietkot maakt je gelukkig. Kies zelf.', 'Tip: Spuit en Zo maakt alles weer schoon. Ook je geweten, tegen betaling.', 'Tip: 10 gouden frikandellen per stad. Dat is meer dan je cholesterol aankan.', 'Tip: Eindje heet eigenlijk Eindhoven, maar dat was te lang voor het bordje.'],
    dj: {
      1: ['Kets FM: de hits van gisteren, voor de mensen van morgen!', 'Kets FM: bij ons is het altijd 2004.', 'Kets FM: met 80% minder praten en 100% meer toeters.'],
      2: ['Kruikenstad Beats: bassen tot je plafond gaat klagen.', 'Kruikenstad Beats: je buurman haat ons. Perfect.', 'Kruikenstad Beats: 808, 909 en 1 frikandel.'],
      3: ['Lichtstad Techno: doe maar alsof je het begrijpt.', 'Lichtstad Techno: dit is het bpm van je hart. Ongeveer.', 'Lichtstad Techno: boem boem boem boem boem.'],
      0: ['Radio uit. Je hoort alleen nog je eigen gedachten. Gevaarlijk.'],
    },
  };

  /* ---------- winkels ---------- */
  GT.SHOPS = {
    frietkot: { title: 'DE VETTE HAP', who: 'dolf', hello: 'Wat mag het zijn? De frikandel is vers. De saus is geheim. De rest is vet.' },
    kapper: { title: 'KAPSALON KARIN', who: 'karin', hello: 'Knippen, kleuren, of gewoon even roddelen? Dat laatste is gratis.' },
    gym: { title: 'SPIERBAL GYM', who: 'trainer', hello: 'Geen pijn, geen gain! Geen gain, geen Instagram!' },
    wapens: { title: 'AMMU-PIET', who: 'piethuis', hello: 'Alles legaal. Vrijwel. Zeg maar niks tegen de gemeente.' },
    kleren: { title: 'KLEDING KEES', who: 'kees', hello: 'Ik heb hoodies in alle kleuren. Zwart is er ook.' },
    spray: { title: 'SPUIT EN ZO', who: 'spuiter', hello: 'Opnieuw gespoten? Dan ben je een ander mens. Voor de politie dan.' },
    casino: { title: 'KANSINO', who: 'croupier', hello: 'De bank wint altijd. Net als mijn ex.' },
    station: { title: 'NS-STATION', who: 'conducteur', hello: 'De trein vertrekt altijd op tijd. Dat zeggen we elk jaar.' },
  };
  GT.HAIRCOLS = ['#1a1410', '#4a3a2a', '#a8a8a8', '#d8b868', '#d03080', '#2a8ad0', '#8a3a2a', '#eee'];
  GT.OUTFITS = [
    { n: 'Zwarte hoodie', shirt: '#1c1c24', pants: '#22304a', price: 0 },
    { n: 'Oranje trainingspak', shirt: '#f08a2a', pants: '#f08a2a', price: 40 },
    { n: 'Rode hoodie', shirt: '#c83030', pants: '#2a2a2a', price: 40 },
    { n: 'Groene joggingbroek', shirt: '#4aa86b', pants: '#2a5a3a', price: 40 },
    { n: 'Paars pak', shirt: '#7a3aa8', pants: '#7a3aa8', price: 60 },
    { n: 'Wit overhemd', shirt: '#f0f0f0', pants: '#2a2a44', price: 80 },
    { n: 'Goudkleurig glitterpak', shirt: '#e8b830', pants: '#e8b830', price: 120 },
  ];

  /* ---------- missies ---------- */
  /* stap-types: goto, kill, ram, getcar, collect, escape, rap, wait, wanted */
  GT.MISSIONS = [
    {
      id: 'm1', city: 'kets', start: 'frietkot', giver: 'dolf', title: 'Frikandel Speciaal', reward: 300,
      intro: [['dolf', 'Ketser! Godzijdank! Een stel hangjongeren heeft mijn frikandellenkar gejat!'], ['ketser', 'Je speciaalste?'], ['dolf', 'M\'n allerspeciaalste. Ik heb de beste frikandel van heel Brabant. Letterlijk. Vraag maar aan de buurvrouw. En aan haar zus.'], ['ketser', 'Ik ga niet vragen waarom de buurvrouw dat weet.'], ['dolf', 'Goed zo. Ze hangen in het park. Sla ze KO, jongen. Netjes. Zonder saus.']],
      steps: [
        { t: 'goto', at: 'park', text: 'Ga naar het park', r: 40 },
        { t: 'kill', n: 3, who: 'thug', at: 'hangplek', text: 'Sla de hangjongeren KO', hostile: true },
        { t: 'goto', at: 'frietkot', text: 'Terug naar De Vette Hap', r: 28 },
      ],
      outro: [['dolf', 'Mijn kar! Mijn bakolie! Mijn... gordijnen? Nee, die zijn van Gerrie.'], ['dolf', 'Hier is $300. En een kapsalon. Die eet je nu op, zo heet is-ie niet.']],
    },
    {
      id: 'm2', city: 'kets', start: 'gerrie', giver: 'gerrie', title: 'Gordijnen Dicht', reward: 400,
      intro: [['gerrie', 'Jij daar! Dat jong met die capuchon! Het is elf uur \'s morgens en ik hoor BASDREUNEN!'], ['ketser', 'Meneer, dat is een nummer. Het heet "Kapsalon Remix".'], ['gerrie', 'Ik noem dat een aanslag op mijn tuinkabouter. De buurman heeft een snelle auto. Breng die weg. Ik heb er een formulier voor.'], ['ketser', 'Wil je dat ik zijn auto steel?'], ['gerrie', 'Ik wil niks. Ik zeg alleen dat hij op de oprit staat en dat de sleutels erin zitten. En dat ik niks gezien heb.']],
      steps: [
        { t: 'getcar', car: 'sport', at: 'gerrie', off: [60, 40], text: 'Pak de oranje auto van de buurman' },
        { t: 'goto', at: 'garage', text: 'Rij de auto naar de garage (rustig aan!)', r: 36, needCar: true },
      ],
      outro: [['gerrie', 'Mooi. Nu is het stil. Alleen de stilte en ik. En de kabouter.'], ['gerrie', 'Hier is $400. Niet zeggen dat ik het gedaan heb.']],
    },
    {
      id: 'm3', city: 'kets', start: 'home', giver: 'mama', title: 'IJsco-Run', reward: 500, unlock: 'tilly',
      intro: [['mama', 'Ketser, jongen! Een ijscoman heeft mijn pinpas meegenomen met een bolletje stracciatella!'], ['ketser', 'Mama, dat gebeurt je elke zomer.'], ['mama', 'Deze keer heeft hij hem NIET teruggegeven. Piet Pistache heet-ie. Ram dat busje tot hij stilstaat.'], ['ketser', 'Mama...'], ['mama', 'En neem een jas mee. Het is fris.']],
      steps: [
        { t: 'ram', n: 4, car: 'icecream', at: 'ijsco', text: 'Piet Pistache vlucht! Ram zijn ijscowagen', hint: 'Zoek een auto en rijd erachteraan' },
        { t: 'goto', at: 'home', text: 'Breng de pinpas terug naar Mama', r: 30 },
      ],
      outro: [['piet', 'Oké, oké! Ik dacht dat het mijn klantenkaart was! Hier!'], ['mama', 'Dank je, schat. Er ligt nog een broodje in de keuken. En als je naar Tilly gaat: draag een muts.'], ['ketser', 'Tilly?'], ['mama', 'Er heeft een Rudi gebeld. Hij klonk als een man die niet gelukkig is, maar het wel leuk vindt.']],
    },
    {
      id: 'm4', city: 'kets', start: 'station', giver: 'conducteur', title: 'Kruikenstad Roept', reward: 200,
      intro: [['conducteur', 'Meneer Ketser? Ik heb een kaartje voor u. Van een zekere Rudi Raaf.'], ['ketser', 'Wie is dat?'], ['conducteur', 'Geen idee. Hij betaalde in pepernoten. Ik heb ze gegeten. Neem de trein naar Tilly, of rij via de snelweg.']],
      steps: [{ t: 'goto', city: 'tilly', at: 'theater', text: 'Reis naar Tilly en ga naar de Schouwburg', r: 36, hint: 'Via NS-station of de snelweg (noordkant)' }],
      outro: [['rudi', 'Daar is ons talent. Ik heb u horen komen. Met mijn oren. Die werken nog.']],
    },
    {
      id: 'm5', city: 'tilly', start: 'theater', giver: 'rudi', title: 'De Hoed Is Een Mening', reward: 500,
      intro: [['rudi', 'Meneer Ketser. Ik ben Rudi Raaf. Beroepsmatig ongemakkelijk. Ik heb vijf carnavalshoeden nodig voor mijn nieuwe voorstelling.'], ['ketser', 'Wat voor voorstelling?'], ['rudi', '"De Hoed Is Een Mening". Het gaat over een man, een hoed en zijn onvermogen om te vertrekken.'], ['ketser', 'Is dat een grap?'], ['rudi', 'Nee. Dat is kunst. Kunst is een grap waar niemand om lacht tot na de subsidie.']],
      steps: [
        { t: 'collect', n: 5, what: 'hoed', text: 'Verzamel de carnavalshoeden' },
        { t: 'goto', at: 'theater', text: 'Lever de hoeden af bij Rudi', r: 36 },
      ],
      outro: [['rudi', 'Vijf hoeden. Vijf meningen. Ik ben ontroerd. Het is bijna alsof ik iets voel.'], ['rudi', 'Hier is $500. Bewaar de bon niet.']],
    },
    {
      id: 'm6', city: 'tilly', start: 'theater', giver: 'rudi', title: 'Het Decor Moet Mee', reward: 700,
      intro: [['rudi', 'Het decor staat bij de kade. In een busje. Dat mijn ex-impresario "per ongeluk" op slot zette.'], ['ketser', 'En de politie?'], ['rudi', 'De politie vindt dat ik het busje niet mag hebben. Ik vind van wel. We zijn het oneens. Dat noemen ze een rechtszaak.'], ['ketser', 'Ik ga het niet vragen.'], ['rudi', 'Goed. Rij het naar de Schouwburg. Probeer niet geschaduwd te worden. Of juist wel. Dat past bij het stuk.']],
      steps: [
        { t: 'getcar', car: 'van', at: 'kade', off: [30, 20], text: 'Pak het decor-busje bij de kade' },
        { t: 'wanted', level: 2 },
        { t: 'goto', at: 'theater', text: 'Breng het busje naar de Schouwburg', r: 40, needCar: true },
        { t: 'escape', text: 'Schud de politie af' },
      ],
      outro: [['rudi', 'Het decor is binnen! En ik ook! En de politie buiten! Perfect. Dat noemen wij "theater".']],
    },
    {
      id: 'm7', city: 'tilly', start: 'theater', giver: 'rudi', title: 'Eindje Roept', reward: 300, unlock: 'eindje',
      intro: [['rudi', 'In Eindje zit een rapper. Big Bitterbal. Hij zegt dat jij geen bars hebt. Alleen bartenders.'], ['ketser', 'Dat is een goeie. Dat moet ik onthouden.'], ['rudi', 'Ga erheen. Clubje Neon. Doe een battle. Verlies niet. Verlies is voor gemeenteraden.']],
      steps: [{ t: 'goto', city: 'eindje', at: 'club', text: 'Ga naar Club Neon in Eindje', r: 36, hint: 'Via NS-station of de snelweg (oostkant)' }],
      outro: [['bitterbal', 'Moet je nou kijken. Het jongetje uit De Kets.']],
    },
    {
      id: 'm8', city: 'eindje', start: 'club', giver: 'bitterbal', title: 'Rap Battle', reward: 1000,
      intro: [['bitterbal', 'Ketser. Ik ben Big Bitterbal. Ik ben knapperig van buiten en zacht van binnen. Net als mijn ego.'], ['ketser', 'Ik hoorde dat jij mij niet serieus neemt.'], ['bitterbal', 'Ik neem niemand serieus. Zelfs mijn belastingadviseur. Laten we battlen. Timing is alles, net als bij mijn eerste date.'], ['ketser', 'Je hebt geen eerste date gehad.'], ['bitterbal', 'Exact. Timing.']],
      steps: [{ t: 'rap', foe: 'bitterbal', text: 'Win de rap battle' }],
      outro: [['bitterbal', 'Wat een bars. Ik heb er een zere buik van gekregen. Respect.'], ['bitterbal', 'Eén ding nog: de wethouder heeft mijn tourvergunning ingetrokken. Hij zit in het Gemeentehuis met zijn lijfwachten.']],
    },
    {
      id: 'm9', city: 'eindje', start: 'club', giver: 'bitterbal', title: 'Het Gemeentehuis', reward: 2000,
      intro: [['bitterbal', 'Wethouder Wanbeleid heeft mijn vergunning ingetrokken omdat mijn bassen "te Brabants" zijn.'], ['ketser', 'Dat is toch geen reden?'], ['bitterbal', 'Dat is het enige wat hij als argument had. Hij heeft ook lijfwachten. Geen koekjes meer.'], ['ketser', 'Ik ga er niet vechten voor een vergunning.'], ['bitterbal', 'Het gaat niet om de vergunning. Het gaat om het principe. En om het gratis eten in het Gemeentehuis.']],
      steps: [
        { t: 'goto', at: 'gemeentehuis', text: 'Ga naar het Gemeentehuis', r: 60 },
        { t: 'kill', n: 8, who: 'security', at: 'gemeentehuis', text: 'Schakel de lijfwachten uit', hostile: true },
        { t: 'escape', text: 'Schud de politie af', level: 3 },
        { t: 'goto', at: 'club', text: 'Terug naar Club Neon', r: 36 },
      ],
      outro: [['wethouder', 'Dit is een rechtszaak! Een inval! Een... een misverstand!'], ['bitterbal', 'Hier is je deel van de buit. En een gouden frikandel. Gemaakt van echt goud. Kun je niet eten.'], ['ketser', 'Van De Kets naar Eindje. Via Tilly.'], ['bitterbal', 'Nu moet je alleen nog terug naar huis. Ik rij niet mee, ik heb een afspraak met mijn eigen schaduw.']],
      finale: true,
    },
  ];

  GT.ENDING = ['Je hebt GTArge uitgespeeld!', 'De Kets, Tilly en Eindje liggen aan je voeten.', 'Maar er zijn nog gouden frikandellen te vinden, banden te laten knallen en kapsalons te eten.', 'Bedankt voor het spelen!'];
})();
