/* GTArge - inhoud: originele personages, dialogen, missies, grappen, winkels */
(function () {
  'use strict';
  const GT = window.GT;

  /* ---------- cast (allemaal verzonnen personages) ---------- */
  const C = (GT.CAST = {
    ketser: { name: 'Ketser', look: { skin: '#b8825a', hair: '#1a1410', style: 'hood', shirt: '#1c1c24', pants: '#22304a', shoes: '#f0f0f0', acc: ['chain'] }, port: { skin: '#b8825a', hair: '#1a1410', style: 'hood', shirt: '#1c1c24', acc: ['chain'], bg: '#7aa0b8', brows: 'flat', mouth: 'flat' } },
    mama: { name: 'Mama Ketser', look: { fem: true, skin: '#e8c4a0', hair: '#a8a8a8', style: 'bun', shirt: '#e87aa0', pants: '#6a5a8a', acc: ['glasses', 'apron'] }, port: { skin: '#e8c4a0', hair: '#a8a8a8', style: 'bun', shirt: '#e87aa0', acc: ['glasses', 'apron'], mouth: 'smile', bg: '#e8c8a8', brows: 'happy' } },
    dolf: { name: 'Gekke Ahmet', look: { skin: '#d8a880', hair: '#0c0c10', style: 'short', shirt: '#f4f0e8', pants: '#3a3a44', fat: 2, acc: ['stache', 'apron'] }, port: { skin: '#d8a880', hair: '#0c0c10', style: 'short', shirt: '#f4f0e8', fat: 1, acc: ['stache'], mouth: 'grin', bg: '#e8d078', brows: 'happy' } },
    gerrie: { name: 'Gerrie Gordijn', look: { skin: '#e8c4a8', hair: '#8a8a8a', style: 'comb', shirt: '#8a7a5a', pants: '#5a5a4a', acc: ['glasses'] }, port: { skin: '#e8c4a8', hair: '#8a8a8a', style: 'comb', shirt: '#8a7a5a', acc: ['glasses'], mouth: 'frown', brows: 'angry', bg: '#b8c8a8' } },
    rudi: { name: 'Rudi Raaf', look: { skin: '#ead0b4', hair: '#101018', style: 'wild', shirt: '#14141c', pants: '#14141c', acc: ['bow'] }, port: { skin: '#ead0b4', hair: '#101018', style: 'wild', shirt: '#14141c', acc: ['bow'], mouth: 'grin', brows: 'raised', bg: '#a8a0c8' } },
    bitterbal: { name: 'Big Bitterbal', look: { skin: '#a8703e', hair: '#111', style: 'beanie', cap: '#3a3a44', shirt: '#d8a020', pants: '#222', acc: ['shades', 'chain', 'grill'], fat: 1 }, port: { skin: '#a8703e', hair: '#111', style: 'beanie', cap: '#3a3a44', shirt: '#d8a020', acc: ['shades', 'chain', 'grill'], mouth: 'grin', bg: '#c8a050' } },
    vanbeek: { name: 'Agent Van Beek', look: { skin: '#e8c4a0', hair: '#4a3a2a', style: 'short', shirt: '#2a4a9a', pants: '#1a2240', acc: ['cap', 'badge', 'stache'] }, port: { skin: '#e8c4a0', hair: '#4a3a2a', style: 'short', shirt: '#2a4a9a', acc: ['cap', 'stache'], mouth: 'flat', brows: 'angry', bg: '#8a98c0' } },
    piet: { name: 'Piet Pistache', look: { skin: '#e8b898', hair: '#5a3a1a', style: 'short', shirt: '#f4f4f4', pants: '#5ba4e6', acc: ['icehat', 'stache'] }, port: { skin: '#e8b898', hair: '#5a3a1a', style: 'short', shirt: '#f4f4f4', acc: ['icehat', 'stache'], mouth: 'open', brows: 'raised', bg: '#f8c8d8' } },
    conducteur: { name: 'Conducteur Koos', look: { skin: '#d8a880', hair: '#333', style: 'short', shirt: '#2f5bd8', pants: '#223', acc: ['cap', 'tie'], cap: '#2f5bd8' }, port: { skin: '#d8a880', hair: '#333', style: 'short', shirt: '#2f5bd8', acc: ['cap', 'tie'], cap: '#2f5bd8', mouth: 'smile', bg: '#9ac0e8' } },
    wethouder: { name: 'Wethouder Wanbeleid', look: { skin: '#f0d0b8', hair: '#bbb', style: 'comb', shirt: '#2a2a40', pants: '#2a2a40', acc: ['tie', 'glasses'] }, port: { skin: '#f0d0b8', hair: '#bbb', style: 'comb', shirt: '#2a2a40', acc: ['tie', 'glasses'], mouth: 'smile', brows: 'raised', bg: '#c8b8a0' } },
    karin: { name: 'Kapster Karin', look: { fem: true, skin: '#e8c4a0', hair: '#d03080', style: 'long', shirt: '#f0e0f0', pants: '#222' }, port: { skin: '#e8c4a0', hair: '#d03080', style: 'long', shirt: '#f0e0f0', mouth: 'smile', bg: '#f0c0e0', brows: 'happy' } },
    piethuis: { name: 'Pieter van Ammu', look: { skin: '#e0b890', hair: '#222', style: 'short', shirt: '#4a4f58', pants: '#222', acc: ['beard'] }, port: { skin: '#e0b890', hair: '#222', style: 'short', shirt: '#4a4f58', acc: ['beard'], bg: '#9aa0a8' } },
    menno: { name: 'Mellow Menno', look: { skin: '#c89a70', hair: '#3a2a1a', style: 'beanie', cap: '#3a8a3a', shirt: '#7a8a3a', pants: '#4a4a3a', acc: ['shades'] }, port: { skin: '#c89a70', hair: '#3a2a1a', style: 'beanie', cap: '#3a8a3a', shirt: '#7a8a3a', acc: ['shades'], mouth: 'smile', brows: 'flat', bg: '#a8d8a0' } },
    trainer: { name: 'Trainer Tjeerd', look: { skin: '#c89868', hair: '#111', style: 'bald', shirt: '#3a6ad0', pants: '#222', acc: ['shades'] }, port: { skin: '#c89868', hair: '#111', style: 'bald', shirt: '#3a6ad0', acc: ['shades'], mouth: 'grin', bg: '#9ac0e8' } },
    kees: { name: 'Kledingkees', look: { skin: '#e8c4a0', hair: '#7a4a2a', style: 'short', shirt: '#2aa88a', pants: '#222' }, port: { skin: '#e8c4a0', hair: '#7a4a2a', style: 'short', shirt: '#2aa88a', mouth: 'smile', bg: '#a8e0d0' } },
    croupier: { name: 'Croupier Cor', look: { skin: '#e8c4a0', hair: '#222', style: 'comb', shirt: '#f4f4f4', pants: '#111', acc: ['bow', 'stache'], stype: 'pencil' }, port: { skin: '#e8c4a0', hair: '#222', style: 'comb', shirt: '#f4f4f4', acc: ['bow', 'stache'], mouth: 'smile', brows: 'raised', bg: '#8a3a5a' } },
    ivo: { name: 'Impresario Ivo', look: { skin: '#cbb59c', hair: '#5a4a3a', style: 'wild', shirt: '#6a5a68', pants: '#3a3a3a', shoes: '#5a4a3a', acc: ['stache'], stype: 'handlebar', thin: true }, port: { skin: '#cbb59c', hair: '#5a4a3a', style: 'wild', shirt: '#6a5a68', acc: ['stache'], mouth: 'frown', brows: 'flat', bg: '#8a8a78' } },
    edwin: { name: 'Berookte Edwin', look: { skin: '#d2a07a', hair: '#3a2a1a', style: 'wild', shirt: '#8a9a4a', pants: '#4a4a3a', shoes: '#c8c0a8', acc: ['shades', 'stache'] }, port: { skin: '#d2a07a', hair: '#3a2a1a', style: 'wild', shirt: '#8a9a4a', acc: ['shades', 'stache'], mouth: 'smile', brows: 'flat', bg: '#c8d8a0' } },
    spuiter: { name: 'Spuiter Sjaak', look: { skin: '#d8a880', hair: '#555', style: 'short', shirt: '#e07a2a', pants: '#333', acc: ['cap'], cap: '#e07a2a' }, port: { skin: '#d8a880', hair: '#555', style: 'short', shirt: '#e07a2a', acc: ['cap'], cap: '#e07a2a', mouth: 'smile', bg: '#e8c898' } },
  });
  GT.portraitFor = (id) => GT.spr.portraitURL(C[id].port);

  /* willekeurige voorbijgangers */
  const SKINS = ['#e8c4a0', '#e0ac82', '#c68a5a', '#a8703e', '#8a5a34', '#f0d0b8'];
  const HAIRS = ['#2a1c14', '#4a3a2a', '#7a4a2a', '#a8a8a8', '#d8b868', '#111', '#8a3a2a'];
  const SHIRTS = ['#d94f3a', '#3a7bd5', '#e8c33a', '#4aa86b', '#e8e8e8', '#9b59b6', '#f0884a', '#2aa8b8', '#e87aa0', '#555'];
  const PANTS = ['#2a4a8a', '#3a3a44', '#6a5a3a', '#222', '#5a7a9a', '#7a3a3a'];
  const STYLES_M = ['short', 'short', 'afro', 'bald', 'wild', 'comb', 'short'], STYLES_F = ['long', 'long', 'bun', 'short', 'wild', 'long'];
  GT.randomLook = function () {
    const p = GT.pick, acc = [];
    if (Math.random() < 0.15) acc.push('glasses');
    if (Math.random() < 0.12) acc.push('strawhat');
    if (Math.random() < 0.1) acc.push('shades');
    const fem = Math.random() < 0.5;   // bepaalt ook of het poppetje met een vrouwen- of mannenstem reageert
    let stype; if (!fem) { const r = Math.random(); if (r < 0.2) { acc.push('stache'); stype = p(['thick', 'thick', 'pencil', 'walrus', 'handlebar']); } else if (r < 0.27) acc.push('beard'); }   // mannen hebben vaker een snor (of baard)
    const hair = p(HAIRS);
    return { fem, skin: p(SKINS), hair, style: p(fem ? STYLES_F : STYLES_M), shirt: p(SHIRTS), pants: p(PANTS), shoes: p(['#eee', '#333', '#8a5a30']), acc, stype, fat: Math.random() < 0.2 ? 1 : 0, long: Math.random() > 0.3 };
  };
  GT.LOOKS = {
    cop: { skin: '#e8c4a0', hair: '#333', style: 'short', shirt: '#2a4a9a', pants: '#1a2240', shoes: '#111', acc: ['cap', 'badge'] },
    me: { skin: '#d8a880', hair: '#222', style: 'short', shirt: '#2a3a52', pants: '#1a2230', shoes: '#111', acc: ['cap', 'stripe'], cap: '#1a2230' },
    thug: { skin: '#e0ac82', hair: '#222', style: 'beanie', cap: '#4a3a3a', shirt: '#7a2a2a', pants: '#2a2a2a', shoes: '#ddd', acc: ['chain'] },
    security: { skin: '#d0a078', hair: '#111', style: 'short', shirt: '#14141c', pants: '#14141c', shoes: '#111', acc: ['shades', 'tie'] },
  };

  /* ---------- teksten en grappen ---------- */
  GT.TXT = {
    crabBark: ['AAAUW! MIJN RUG!', 'IK GEEF ME OVER! ECHT!', 'TIKKEN! IK TIK AF!', 'MIJN WERVELS! ZE ZIJN NIEUW!', 'MAMAAA! ER IS EEN GEK!', 'IK HEB VANDAAG NOG NIKS GEDAAN!', 'DIT IS NIET GEZOND!'],
    barkHit: ['Ik heb een pacemaker. Hij is nu boos.', 'Dit gaat in mijn dagboek.', 'Mijn moeder slaat harder. En die is dood.', 'Au. Ik voel dat. Hier. En hier.', 'Weet jij wie ik ben? Ik ook niet.', 'Ik ga je opeten. Niet nu. Later.', 'Dat was mijn lievelingsgezicht!', 'Ik ben vader! Gedeeltelijk!'],
    barkFlee: ['AAAH!', 'HELP!', 'Niet mijn gezicht! Dat is nieuw!', 'POLITIE! Of een ambulance! Of Albert Heijn!', 'Ik heb kinderen! Ze zijn niet van mij!', 'MAMAAA!', 'Ik ben net gescheiden!'],
    barkIdle: ['Ik ben vannacht gestorven. Het viel mee.', 'Mijn vrouw is weg. De hond is gebleven. Ik weet niet wie ik mis.', 'Ik heb een tumor. Hij heet Henk. We hebben een band.', 'Ik wil niks. Ik wil alleen dat jij weggaat.', 'Ik ruik naar dürüm en ik vind het prima.', 'Ik heb vandaag drie keer gehuild. Bij de Gamma.', 'Mijn kat kijkt naar me. Alsof ik iets moet.', 'Kets of Tilly? Het is allemaal één grote parkeerplaats.', 'Ik was ooit iemand. Nu ben ik dit.', 'Heb jij ook zo\'n zin om iemand iets aan te doen?', 'Mijn buurman heeft een drone. Ik heb een bijl. We komen eruit.', 'Als ik dood ben mag je mijn fiets. Hij heeft geen zadel.', 'Ik heb honger. Maar niet voor eten.', 'Zeg jongen. Ben jij die gast van het nieuws? Nee? Jammer.', 'Ik zei géén teringhete saus op mijn dürüm! Ik zei het twee keer!', 'Mijn leven is een wachtkamer zonder tijdschriften.'],
    barkCop: ['Stop! Of ik doe iets met mijn gezicht!', 'U staat onder arrest! Het is niet persoonlijk!', 'Handen omhoog! Of omlaag! Maakt mij niks uit!', 'Ik heb hier een formulier voor!', 'Blijf staan! Ik ben ook bang!', 'In naam van de wet en mijn vrouw!'],
    barkCarjack: ['Hé! Mijn auto! Ik moet naar de Gamma!', 'Dief! Ik heb er net nog gras uitgehaald!', 'Mijn stoelverwarming!', 'Er ligt een lijk in de kofferbak! Neem hem maar mee!', 'Hij is niet van mij! Maar ik hou van hem!'],
    junkBeg: ['Heb je een euro? Voor de bus. Er is geen bus.', 'Mijn vrouw is weg. Mijn tanden ook. Heb je wat?', 'Ik ben niet dakloos. Ik ben tussen huizen.', 'Ik was ooit accountant. Dat was het begin van het einde.', 'Heb je vuur? Of een reden?', 'Ik heb een plan. Het is alleen kwijt.', 'Een tientje en ik vergeet dat ik je gezien heb.', 'Ik ruik naar de dood. Maar goedkoop.', 'Mijn dealer is ook mijn beste vriend. Dat is erger.', 'Een muntje? Ik beloof dat ik het niet aan eten besteed.', 'Ken jij Piet? Piet kent mij. Piet heeft me nodig.'],
    junkSit: ['Ssst. Ik ben in gesprek met mijn leverancier.', 'Dit is geen pijp. Dit is een hobby met uitzicht.', 'Ik rook alleen in het weekend. Het is altijd weekend.', 'Niet kijken. Dit is een privezaak.', 'Mijn pijp is trouwer dan mijn ex.', 'Ga weg. Je staat tussen mij en mijn ziel.', 'Jongen. Ga studeren. Of kom zitten.', 'Ik zie dingen. Jij ook. Jij bent er een.'],
    junkHit: ['Slaan helpt niet. Ik voel niks. Dat is het hele punt.', 'Doe maar. Het is de leukste aandacht van de week.', 'Au. Ik voelde iets. Bedankt.'],
    edwinBark: ['Rustig. Alles is rustig. Jij ook. Straks.', 'Ik ben niet berookt. De wereld is vaag.', 'Adem in. Adem nog een keer in. Nog een keer.', 'Mijn klapperjonko heet Henk. Hij is lief voor mij.', 'Kom maar. Ik voel niks. Dat is mijn kracht.', 'Hier. Even proeven. Het smaakt naar Dinsdag.', 'Wie is jouw moeder? Ik ken haar vast. Ik ken iedereen. Dat is het probleem.'],
    wasted: ['Je lag zo lekker. Opstaan hoeft niet.', 'Dood. Het viel mee. Vooral stil.', 'Je moeder wordt gebeld. Ze neemt niet op.', 'Kapot. Zoals je kansen.', 'Ik zie het licht. Het is de Gamma.', 'Het ziekenhuis stuurt de rekening. Naar je erfgenamen. Je hebt geen erfgenamen. Naar de hond.'],
    busted: ['Je hebt het recht te zwijgen. Doe dat dan ook.', 'Agent Van Beek: "Ik zie wat je deed. Ik heb er een mening over. Ik hou hem voor me."', 'Je mag één telefoontje. Je hebt niemand.', 'De cel ruikt naar kapsalon. Dat is geen toeval. Dat is straf.', 'Agent Van Beek: "Handboeien zijn voor het vertrouwen."', 'Je zit. Je denkt na. Er komt niks. Dat is de straf.'],
    tips: ['Tip: eet je te veel vergeelde dürüm döners, dan wordt je dik. Ook als je niks eet.', 'Tip: Spuit en Zo maakt alles schoon. Behalve je geweten. Dat is een kwestie van tijd.', 'Tip: de politie houdt van donuts. In Nederland houden ze van kaassoufflé en jouw ellende.', 'Tip: de gym maakt je sterker, Gekke Ahmet maakt je gelukkig. Kies maar wie je moeder moet teleurstellen.', 'Tip: springen kan met X. Probeer het bij de politie. Het helpt niet, maar je ziet er sportief uit.', 'Tip: chill is een staat van zijn. Agenten kunnen er ook in komen. Vraag Menno.', 'Tip: een ondergezeken pizza geeft meer HP dan een dürüm. Een dürüm geeft meer verhalen. Reken maar uit.'],
    dj: {
      1: ['Kets FM: de hits van gisteren. Gisteren was ook niks.', 'Kets FM: bij ons is het altijd 2004. Je hebt geen idee hoe erg dat is.', 'Kets FM: wij draaien alleen nummers waar de artiest spijt van heeft.'],
      2: ['Kruikenstad Beats: bassen tot je plafond om vergeving vraagt.', 'Kruikenstad Beats: je buurman haat ons. Perfect.', 'Kruikenstad Beats: 808, 909 en een vergeelde dürüm.'],
      3: ['Lichtstad Techno: doe maar alsof je het begrijpt. Niemand begrijpt het.', 'Lichtstad Techno: dit is het bpm van je hart. Na twee pillen.', 'Lichtstad Techno: boem. Boem. Boem. Dat is het hele nummer. Het kost veertien euro.'],
      0: ['Radio uit. Je hoort alleen nog je eigen gedachten. Dat is nooit goed nieuws.'],
    },
  };

  /* ---------- winkels ---------- */
  GT.SHOPS = {
    frietkot: { title: 'GEKKE AHMET', who: 'dolf', hello: 'Hey vuile kutjonge! Wat mag het zijn? Ik heb vergeelde dürüm döner, ondergezeken pizza en spijt. De spijt is gratis. De saus is teringhete. Dat is geen waarschuwing. Dat is reclame.' },
    kapper: { title: 'KAPSALON KARIN', who: 'karin', hello: 'Knippen, kleuren of roddelen? Dat laatste is gratis. Ik weet dingen over je moeder. En over je oom. Vooral over je oom.' },
    gym: { title: 'SPIERBAL GYM', who: 'trainer', hello: 'Geen pijn, geen gain! Geen gain, geen Instagram! Geen Instagram, geen mens! Je bent nu nog niemand, Ketser. Dat is een uitgangspunt.' },
    wapens: { title: 'AMMU-PIET', who: 'piethuis', hello: 'Alles legaal. Vrijwel. Het enige dat hier niet legaal is, ben ik.' },
    kleren: { title: 'KLEDING KEES', who: 'kees', hello: 'Hoodies in alle kleuren. Zwart ook. Dat is geen kleur maar een houding. Een depressie met capuchon.' },
    spray: { title: 'SPUIT EN ZO', who: 'spuiter', hello: 'Opnieuw gespoten? Dan ben je een ander mens. Voor de politie dan. Voor God blijf je dezelfde sukkel.' },
    casino: { title: 'KANSINO', who: 'croupier', hello: 'De bank wint altijd. Net als mijn ex. Die won alles. Ook de hond. Ook mijn zelfrespect.' },
    crackschuur: { title: 'DE CRACKSCHUUR', who: 'menno', hello: 'Welkom bij De Crackschuur. Koffie hebben we niet. Dat was de vorige eigenaar. Die is even weg. Onder de schuur.' },
    station: { title: 'NS-STATION', who: 'conducteur', hello: 'De trein vertrekt altijd op tijd. Dat zeggen we elk jaar. Dan lachen we. Dan huilen we.' },
  };
  GT.HAIRCOLS = ['#1a1410', '#4a3a2a', '#a8a8a8', '#d8b868', '#d03080', '#2a8ad0', '#8a3a2a', '#eee'];
  GT.OUTFITS = [
    { n: 'Zwarte hoodie', shirt: '#1c1c24', pants: '#22304a', price: 0, hoodie: true },
    { n: 'Oranje trainingspak', shirt: '#f08a2a', pants: '#f08a2a', price: 40 },
    { n: 'Rode hoodie', shirt: '#c83030', pants: '#2a2a2a', price: 40, hoodie: true },
    { n: 'Groene joggingbroek', shirt: '#4aa86b', pants: '#2a5a3a', price: 40 },
    { n: 'Paars pak', shirt: '#7a3aa8', pants: '#7a3aa8', price: 60 },
    { n: 'Wit overhemd', shirt: '#f0f0f0', pants: '#2a2a44', price: 80 },
    { n: 'Goudkleurig glitterpak', shirt: '#e8b830', pants: '#e8b830', price: 120 },
  ];

  /* ---------- missies ---------- */
  /* stap-types: goto, kill, ram, getcar, garage, tow, towdrop, collect, escape, rap, wait, wanted */
  GT.MISSIONS = [
    {
      id: 'm1', city: 'kets', start: 'frietkot', giver: 'dolf', title: 'Dürüm Speciaal', reward: 300,
      intro: [["dolf", "Hey vuile kutjonge! Ga zitten. Nee, blijf staan. Ze hebben mijn dönerkar gejat. Mijn KAR. Daar draait het spit op. Dertig jaar vergeelde dürüm, laag voor laag. Dat is geen vlees meer, dat is een erfenis."], ["ketser", "Wie?"], ["dolf", "Een paar hangjongeren. Zestien, zeventien. Geen ruggengraat, wel een capuchon. Ze hangen in het park, waar de gemeente het gras niet maait omdat ze het liever ziet wegrotten."], ["ketser", "Wil je dat ik ze aangeef?"], ["dolf", "Aangeven. Hahaha. Je bent echt van dit dorp. Nee, jongen. Je slaat ze bewusteloos. Netjes, zonder saus. Een slapend kind is ook maar een mens met minder opties."], ["ketser", "Waarom willen ze een dönerkar?"], ["dolf", "Ze verkopen mijn dürüm door aan studenten in Tilly en Eindje. Als streetfood. Mijn dürüm is geen streetfood. Mijn dürüm is een misdrijf met knoflooksaus."], ["dolf", "En pas op voor Berookte Edwin. Hij is de baas van die hangjongeren. Hij heeft altijd een klapperjonko in zijn hand. Ik heb hem nog nooit zonder gezien. Zijn moeder ook niet."], ["ketser", "Wat doet zo'n ding?"], ["dolf", "Hij blaast rook in je gezicht en dan vind je alles ineens prima. Ook dat je wordt geslagen. Houd afstand. Of adem door je mond. Of niet. Het maakt toch niks uit."]],
      steps: [
        { t: 'goto', at: 'park', text: 'Ga naar het park', r: 40 },
        { t: 'kill', n: 4, who: 'thug', boss: 'edwin', at: 'hangplek', text: 'Sla de hangjongeren en Berookte Edwin KO', hostile: true },
        { t: 'goto', at: 'frietkot', text: 'Breng de dönerkar terug naar Gekke Ahmet', r: 28 },
      ],
      outro: [["dolf", "Hey vuile kutjonge! Mijn kar. Mijn spit. Alle dertig jaar dürüm zitten er nog op. Alleen de vrolijkheid niet. Die was er nooit."], ["ketser", "Berookte Edwin lag te lachen terwijl ik hem sloeg."], ["dolf", "Dat is zijn manier van huilen. Hier is $300. En een vergeelde dürüm döner. Drie weken oud. Hij kijkt je aan. Niet terugkijken."], ["ketser", "Ik ga hem niet opeten."], ["dolf", "Dat zeggen ze allemaal. Tot het donker wordt."]],
    },
    {
      id: 'm2', city: 'kets', start: 'gerrie', giver: 'gerrie', title: 'Gordijnen Dicht', reward: 400,
      intro: [["gerrie", "Jij daar. Capuchon. Het is elf uur 's ochtends en ik hoor BASDREUNEN. Mijn pacemaker doet mee. Ik ben eenenzeventig en ik moet dansen."], ["ketser", "Meneer, dat is een nummer. Het heet 'Kapsalon Remix'."], ["gerrie", "Het is een aanslag. Op mijn tuinkabouter, op mijn rust, op het restje leven dat ik nog heb. De buurman start zijn oranje sportwagen om half zeven. Hij kijkt me aan terwijl hij gas geeft."], ["ketser", "Wat wil je dat ik doe?"], ["gerrie", "Ik wil niks. Ik zeg alleen dat de sleutels erin zitten. En dat ik niks heb gezien. Ik zie al jaren niks. Mijn ogen zijn mijn beste alibi."], ["gerrie", "Zet hem in jóuw garagebox. Dat blauwe gebouwtje met het gele bord GARAGE. Heeft de gemeente aan iedereen uitgedeeld. Behalve aan mij, ik heb een rolator."], ["ketser", "In elke stad zo'n box?"], ["gerrie", "In élke stad. Kets, Tilly, Eindje, overal een eigen box. Eén plekje per stad, en wat je erin zet blijft staan tot je terugkomt. Rijd naar de deur, druk op ACTIE en klaar."], ["gerrie", "Rustig rijden, hè. Ik heb een reputatie. Op papier."]],
      steps: [
        { t: 'getcar', car: 'sport', at: 'gerrie', off: [60, 40], text: 'Pak de oranje auto van de buurman' },
        { t: 'garage', at: 'garagebox', text: 'Zet de auto in je garagebox (blauw gebouwtje, geel GARAGE-bord)' },
      ],
      outro: [["gerrie", "Stilte. Eindelijk. Hoor je dat? Dat is het geluid van een man die wint."], ["ketser", "De auto staat in mijn garagebox. Kan ik hem daar later weer uithalen?"], ["gerrie", "Altijd. Gratis gerepareerd, zonder vragen. En in elke stad heb je zo'n box, dus je kunt in Tilly of Eindje ook een leuke auto wegzetten. Handig als je niet wilt dat de politie er een mening over krijgt."], ["gerrie", "Hier is $400. Als iemand vraagt: ik was thuis. Ik ben altijd thuis. Dat is mijn tragedie."]],
    },
    {
      id: 'm3', city: 'kets', start: 'home', giver: 'mama', title: 'IJsco-Run', reward: 500, unlock: 'tilly',
      intro: [["mama", "Ketser, schat. De ijscoman heeft mijn pinpas. Ik gaf hem die voor een bolletje stracciatella en hij gaf hem niet terug. Zo gaat dat. Daar ben ik aan gewend. Eerst mannen, nu ijsco's."], ["ketser", "Mama, dat gebeurt elke zomer."], ["mama", "En elke zomer neem ik het hem minder kwalijk. Dat is het gevaarlijke. Piet Pistache heet hij. Ram dat busje tot hij stilstaat. Of tot hij erin blijft, dat maakt mij niet uit."], ["ketser", "Mama..."], ["mama", "En neem een jas mee. Je vader had ook geen jas. Kijk waar hij nu is."], ["ketser", "Waar is hij?"], ["mama", "Geen idee. Maar hij had geen jas."]],
      steps: [
        { t: 'ram', n: 4, car: 'icecream', at: 'ijsco', text: 'Piet Pistache vlucht! Ram zijn ijscowagen', hint: 'Zoek een auto en rijd erachteraan' },
        { t: 'goto', at: 'home', text: 'Breng de pinpas terug naar Mama', r: 30 },
      ],
      outro: [["piet", "Oké, oké! Ik dacht dat het een klantenkaart was! Tien ijsjes en de elfde is gratis! Ik ben ook maar een man met een belletje!"], ["mama", "Dank je, schat. Er ligt een broodje in de keuken. Van gisteren. Net als alles hier. Ik ook."], ["mama", "Oh, en er heeft een Rudi gebeld. Uit Tilly. Hij klonk als een man die ongelukkig is en dat lekker vindt."], ["ketser", "Tilly?"], ["mama", "Draag een muts. Het is er koud en de mensen zijn er hartelijk. Dat is erger."]],
    },
    {
      id: 'm3b', city: 'kets', start: 'gerrie', giver: 'gerrie', title: 'Sleep Het Weg', reward: 350,
      intro: [["gerrie", "Ah, de capuchon. Kijk daar. Die camper. Staat er sinds 2019 en rijdt niet. Hij staat. Hij heeft ook een mening, maar rijden doet hij niet."], ["ketser", "Is dat van de buurman?"], ["gerrie", "Van de buurman. Die is op vakantie. Al vier jaar. Naar Spanje, zegt hij. Ik heb hem nooit zien vertrekken. De camper wel. Elke dag, in mijn raam."], ["ketser", "En wat moet ik ermee?"], ["gerrie", "Weg. Slepen. Bij het park staat een tractor, een Ouwe Mesttrekker. Van boer Wim. Ook op vakantie. Iedereen is hier op vakantie. Dit dorp is een wachtkamer met gras."], ["gerrie", "Rij achteruit tegen de camper, druk op ACTIE en hij zit vast aan de trekhaak. Sleep hem naar de zandvlakte aan de oostkant en koppel hem los. Daar mag alles liggen. Zelfs ik, volgens mijn huisarts."], ["ketser", "Wat zegt die huisarts nog meer?"], ["gerrie", "Geen idee. Ik luister nooit naar het einde. Dat is mijn methode."]],
      steps: [
        { t: 'getcar', car: 'tractor', at: 'park', off: [44, 8], text: 'Pak de tractor bij het park' },
        { t: 'tow', car: 'van', at: 'gerrie', off: [-6, 40], name: 'Kapotte Camper van de Buurman', text: 'Rij achteruit tegen de kapotte camper en haak hem aan (ACTIE)' },
        { t: 'towdrop', at: 'zand', r: 64, text: 'Sleep de camper naar de zandvlakte (oostkant)' },
      ],
      outro: [["gerrie", "Weg! Ik zie weer straat. En grind. En een kat. Wie had gedacht dat hier een kat woonde."], ["gerrie", "Hier is $350. En als de buurman terugkomt: de camper is gestolen. Door een tractor. Dat is geen leugen, dat is een beschrijving."]],
    },
    {
      id: 'm4', city: 'kets', start: 'station', giver: 'conducteur', title: 'Tilly Roept', reward: 200,
      intro: [["conducteur", "Meneer Ketser? Ik heb een kaartje voor u. Van een zekere Rudi Raaf. Betaald in pepernoten. Ik heb ze opgegeten. Gewogen, geteld en opgegeten. Dat is mijn werk."], ["ketser", "Wie is die Rudi?"], ["conducteur", "Ik ben conducteur, geen priester. Ik vraag niet wie iemand is. Ik vraag alleen wie betaald heeft. Dat was niemand. Hij gaf pepernoten."], ["conducteur", "Neem de trein naar Tilly. Of rij zelf, via de snelweg. De trein heeft vertraging. De snelweg ook. Het leven heeft vertraging."]],
      steps: [{ t: 'goto', city: 'tilly', at: 'theater', text: 'Reis naar Tilly en ga naar de Schouwburg', r: 36, hint: 'Via NS-station of de snelweg (noordkant)' }],
      outro: [["rudi", "Daar is ons talent. Ik hoorde u komen. Met mijn oren. Die werken nog. Mijn ziel niet, maar mijn oren wel."]],
    },
    {
      id: 'm5', city: 'tilly', start: 'theater', giver: 'rudi', title: 'De Hoed Is Een Mening', reward: 500,
      intro: [["rudi", "Meneer Ketser. Rudi Raaf. Beroepsmatig ongemakkelijk, privé nog erger. Ik heb vijf carnavalshoeden nodig voor mijn nieuwe voorstelling."], ["ketser", "Waar gaat het over?"], ["rudi", "'De Hoed Is Een Mening.' Een man, een hoed en zijn onvermogen om te vertrekken. Aan het eind sterft hij. De hoed niet."], ["ketser", "Is dit een grap?"], ["rudi", "Nee. Kunst. Kunst is een grap waar niemand om lacht tot na de subsidie. Zoek die hoeden. Ze liggen overal. Ik heb ze er zelf neergegooid. Dat noemen we regie."]],
      steps: [
        { t: 'collect', n: 5, what: 'hoed', text: 'Verzamel de carnavalshoeden' },
        { t: 'goto', at: 'theater', text: 'Lever de hoeden af bij Rudi', r: 36 },
      ],
      outro: [["rudi", "Vijf hoeden. Vijf meningen. Ik ben ontroerd. Ik voel iets. Het is vast mijn blaas."], ["rudi", "Hier is $500. Bewaar de bon niet. Dit gesprek heeft nooit plaatsgevonden. Net als mijn jeugd."]],
    },
    {
      id: 'm6', city: 'tilly', start: 'theater', giver: 'rudi', title: 'Het Decor Moet Mee', reward: 700,
      intro: [["rudi", "Het decor staat bij de kade. In een busje dat mijn ex-impresario op slot heeft gedaan. Hij zegt: per ongeluk. Hij zegt alles per ongeluk. Zijn kinderen ook."], ["ketser", "En de politie?"], ["rudi", "De politie vindt dat het busje van hem is. Ik vind van mij. We zijn het oneens. Dat noemen ze een rechtszaak. Ik noem het een gesprek met een bijl."], ["ketser", "Ik ga niet vragen of dat letterlijk is."], ["rudi", "Goed. Rij het naar de Schouwburg. Laat je maar volgen, dat past bij het stuk. De hoofdpersoon wordt ook achtervolgd. Door zijn jeugd."]],
      steps: [
        { t: 'getcar', car: 'van', at: 'kade', off: [30, 20], text: 'Pak het decor-busje bij de kade', junk: 'ivo', talk: [['ivo', 'Ah. De jongen van Rudi. Wacht. Ik ken je niet. Maar ik ken die blik. Je hebt ook honger.'], ['ketser', 'Ik zoek het busje met het decor.'], ['ivo', 'Mijn busje. Ik was impresario. Ik had een vrouw, twee kinderen en een Volvo. Nu heb ik een pijp en een busje waar ik niet meer in mag.'], ['ketser', 'Rudi zegt dat het per ongeluk was.'], ['ivo', 'Rudi liegt. Ik heb dat busje niet op slot gedaan. Ik was er te stoned voor. Ik heb de sleutels geruild met een duif.'], ['ketser', 'Een duif.'], ['ivo', 'Hij gaf me een idee. Het was een slecht idee. Neem het busje. Het staat open. Alles staat open. Ook ik.'], ['ivo', 'En als je Rudi ziet: zeg dat ik niet meer boos ben. Ik ben niks meer. Dat is rustig.']] },
        { t: 'wanted', level: 2 },
        { t: 'goto', at: 'theater', text: 'Breng het busje naar de Schouwburg', r: 40, needCar: true },
        { t: 'escape', text: 'Schud de politie af' },
      ],
      outro: [["rudi", "Het decor is binnen! Ik ben binnen! De politie is buiten! Perfect. Dat noemen wij theater. In de rest van het land heet het een aanhouding."], ["ketser", "Ivo zit nog bij de kade. Hij zegt dat hij niet meer boos is."], ["rudi", "Natuurlijk niet. Hij voelt niks meer. Dat is zijn beste rol."]],
    },
    {
      id: 'm7', city: 'tilly', start: 'theater', giver: 'rudi', title: 'Eindje Roept', reward: 300, unlock: 'eindje',
      intro: [["rudi", "In Eindje woont een rapper. Big Bitterbal. Hij zegt dat jij geen bars hebt. Alleen bartenders."], ["ketser", "Die was goed. Die ga ik onthouden."], ["rudi", "Dat is het probleem met goede grappen. Ze komen altijd van de verkeerde mensen. Ga naar Club Neon en doe een battle. Verlies niet. Verlies is voor gemeenteraden. En voor mijn vader."]],
      steps: [{ t: 'goto', city: 'eindje', at: 'club', text: 'Ga naar Club Neon in Eindje', r: 36, hint: 'Via NS-station of de snelweg (oostkant)' }],
      outro: [["bitterbal", "Moet je nou kijken. Het jongetje uit De Kets. Ruikt naar dönervet en onderdrukte woede. Welkom."]],
    },
    {
      id: 'm8', city: 'eindje', start: 'club', giver: 'bitterbal', title: 'Rap Battle', reward: 1000,
      intro: [["bitterbal", "Ketser. Big Bitterbal. Knapperig van buiten, zacht van binnen, en een kern die niemand wil kennen. Net als mijn ego."], ["ketser", "Ik hoorde dat jij mij niet serieus neemt."], ["bitterbal", "Ik neem niemand serieus. Mijn belastingadviseur niet. Mijn moeder niet. Mijn eigen gezicht niet, dat zie je zo. Laten we battlen. Timing is alles. Net als bij mijn eerste date."], ["ketser", "Je hebt geen eerste date gehad."], ["bitterbal", "Exact. Timing."]],
      steps: [{ t: 'rap', foe: 'bitterbal', text: 'Win de rap battle' }],
      outro: [["bitterbal", "Wat een bars. Ik heb er een zere buik van. Of het is de kapsalon van gisteren. Respect."], ["bitterbal", "Eén ding nog. De wethouder heeft mijn tourvergunning ingetrokken. Hij zit in het Gemeentehuis met zijn lijfwachten. Zijn schuldgevoel heeft hij thuisgelaten. Dat doet hij altijd."]],
    },
    {
      id: 'm9', city: 'eindje', start: 'club', giver: 'bitterbal', title: 'Het Gemeentehuis', reward: 2000,
      intro: [["bitterbal", "Wethouder Wanbeleid heeft mijn vergunning ingetrokken. Mijn bassen zijn 'te Brabants'. Dat zei hij hardop. Met zijn mond."], ["ketser", "Is dat een reden?"], ["bitterbal", "Het is het enige wat hij had. Verder heeft hij lijfwachten, een dure pen en een vrouw die hem haat. Geen koekjes meer in dat gebouw."], ["ketser", "Ik ga niet vechten voor een vergunning."], ["bitterbal", "Het gaat niet om de vergunning. Het gaat om het principe. En om het gratis eten in het Gemeentehuis. Er staat een schaal worstenbroodjes. Dat is corruptie met bladerdeeg."]],
      steps: [
        { t: 'goto', at: 'gemeentehuis', text: 'Ga naar het Gemeentehuis', r: 60 },
        { t: 'kill', n: 8, who: 'security', at: 'gemeentehuis', text: 'Schakel de lijfwachten uit', hostile: true },
        { t: 'escape', text: 'Schud de politie af', level: 3 },
        { t: 'goto', at: 'club', text: 'Terug naar Club Neon', r: 36 },
      ],
      outro: [["wethouder", "Dit is een rechtszaak! Een inval! Een... een misverstand! Ik ben democratisch gekozen! Door mijn zwager en twee zwevende kiezers!"], ["bitterbal", "Hier is je deel van de buit. En een vergeelde dürüm döner. Drie weken oud. Hij kijkt je aan."], ["ketser", "Van De Kets naar Eindje. Via Tilly. Voor een worstenbroodje."], ["bitterbal", "Zo begint elke revolutie. Nu moet je nog naar huis. Ik rij niet mee, ik heb een afspraak met mijn schaduw. Hij is gestopt met praten."]],
      finale: true,
    },
  ];

  GT.ENDING = ['Je hebt Grand Theft Arge uitgespeeld!', 'De Kets, Tilly en Eindje liggen aan je voeten. Ze ruiken er niet beter van.', 'Er liggen nog vergeelde dürüm döners, een Droomkever en genoeg agenten om in slaap te blazen.', 'Bedankt voor het spelen. Ga naar buiten. Of niet.'];
})();
