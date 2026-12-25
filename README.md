# Grand Theft Arge (aka GTArge)

Een open-wereld spel in een moderne pixel-3D-stijl (echte 3D, op lage resolutie gerenderd en pixelig opgeschaald, met één vaste camerahoek), dat zich afspeelt in **De Kets**, **Tilly** en **Eindje**. Draait volledig in de browser (WebGL via three.js, geen build-stap), op pc én smartphone.

## Direct proberen

- **Op je computer:** dubbelklik op `index.html`. Of, mooier (met offline-ondersteuning):
  ```bash
  python3 -m http.server 8000
  # open daarna http://localhost:8000
  ```
- **Op je telefoon:** open de Netlify-URL (zie hieronder) en draai je telefoon liggend. "Toevoegen aan beginscherm" geeft een schermvullende app.

## Besturing

| | Pc | Telefoon |
|---|---|---|
| Lopen / sturen | `WASD` of pijltjes | sleep links op het scherm (te voet én in de auto: duw naar waar je heen wilt, de stand van de auto bepaalt vooruit of achteruit) |
| Springen / wheelie (motor) | `X` | SPRING-knop (in de motor: WHEELIE) |
| Joint / hasj / space cake gebruiken | `U` (`I` wisselt van spul) | GEBRUIK-knop (alleen zichtbaar als je iets bij je hebt) |
| Rennen (te voet) / remmen en handrem (in de auto) | `Shift` / `Spatie` | REN-knop te voet, REM-knop in de auto |
| Slaan / schieten (zonder wapen: combo's) | `Spatie` of `J` | SLA-knop |
| Aan het oor trekken (vasthouden, vlak bij iemand) | `G` | OOR-knop (alleen te voet) |
| Praten, winkelen, in- en uitstappen | `E` | ACTIE-knop |
| Wapen wisselen (te voet) | `Q` | WAPEN-knop (ook de klapperjonko, de bazooka en de vergeelde dürüm) |
| Vlammenwerper (alleen in de Droomkever) | `F` (of `Q`) | VUUR-knop |
| Radio Arge.: volgend nummer (alleen als je in een voertuig zit) | `R` | RADIO-knop (alleen zichtbaar in een voertuig) |
| Radio Arge.: aan/uit (alleen in een voertuig) | `T` | pauzemenu → Radio Arge. |
| Radio Arge.: harder / zachter (in een voertuig) | `+` en `−` (ook `[` en `]`) | ♪+ en ♪−  knoppen in de auto, of de volumeschuif in het Radio-paneel (pauzemenu) |
| Garagebox: auto stallen of wisselen / te voet de auto eruit halen | `E` bij de GARAGE-deur | ACTIE-knop |
| Tractor: iets aanhaken / loskoppelen | `E` (de tekst verschijnt in beeld) | ACTIE-knop |
| Claxon | `H` | TOET-knop |
| Pauze | `Esc` of `P` | II-knop |

## Wat zit erin

- Drie steden met eigen kaart, verkeer, voetgangers, politie en dag/nacht-cyclus, met reizen via het station of over de snelweg.
- 10 verhaalmissies (te voet, met auto's, achtervolgingen, een rap battle) en 30 verzamelbare vergeelde dürüm döners.
- Wanted-systeem met 5 sterren, politie te voet en met auto's, ME-bussen op hoge niveaus.
- Winkels: eettent Gekke Ahmet (vergeelde dürüm döner, teringhete saus, ondergezeken pizza, over de datum B-merk cola), kapper, sportschool, wapenwinkel, kledingwinkel, autospuiterij, casino (gokkast), het NS-station en coffeeshop **De Crackschuur** (rode schuur, in alle drie de steden).
- **Springen** (`X` / SPRING): handig tegen de politie. In de lucht kunnen agenten je niet pakken en vliegen kogels onder je door.
- **De Crackschuur**: koop een wiet-joint, hasj of space cake en gebruik ze met `U`. Het hoofdpersonage steekt op of eet, en het scherm krijgt een tijdelijke 'Fear and Loathing'-trip (kleurverschuiving, echo, golvende beelden). Space cake werkt pas na ongeveer 12 seconden.
- **Klapperjonko** (alleen te koop in De Crackschuur, duurder dan joint, hasj en cake): blaast een rookwolk. Wie hem inademt wordt chill en valt in slaap, agenten ook. Een chille agent arresteert, schiet en achtervolgt niet. Navullen kan bij Menno.
- **De Droomkever**: één zeldzame roze auto, geparkeerd in Tilly bij de oude fabriek. Alleen als je erin rijdt draait de onuitgebrachte track *Droomland*, op geen enkele andere zender.
- **Alle voertuigen hebben een grappige naam**, die even in beeld komt als je instapt: de Duffe Bak (hatchback), de Besjefte Wagon (sedan), de Verschrikkelijke Begaaibak (bestelbus), de Groene Heer (de hovercraft met de wietplant), de Afgetrapte 180 cc (een rood-zwarte Gilera Runner), de Uit de baarmoeder getrokken kutbus, de Veel te dure en standaard te late zwarte taxi, de Flinke Klapperbak, de Zwetende Blauwe Zweefmobiel, de Vurige Droomkever en nog meer.
- **De Vurige Droomkever heeft vlammenwerpers** (`F`, of `Q` / VUUR op de telefoon). Het vuur kost brandstof: de balk onderin loopt leeg zolang je vuurt en vult zich langzaam weer aan zodra je stopt. Is hij leeg, dan blijft het wapen even op slot. Voetgangers vatten vlam, auto's gaan branden.
- **Berookte Edwin** is de baas van de hangjongeren in missie 1 (*Dürüm Speciaal*). Hij houdt afstand, blaast rook (jij krijgt een trip) en je moet hem ook KO slaan voordat de missie verder gaat. Hij laat zijn klapperjonko vallen.
- **Wheelies op de Afgetrapte 180 cc** (`X` / WHEELIE): voorwiel omhoog en harder, maar je stuurt slechter en te lang volhouden mag niet (hij koelt dan even af).
- **Wapens laten vallen**: een agent of bewaker die je KO slaat, laat zijn pistool vallen (ME'ers hun uzi). Pak het op, met munitie.
- **De bazooka** ligt ergens verstopt in Tilly (zoek achter de oude fabriek). Eén raket maakt een auto kapot. Auto's in de buurt gaan meestal ook in brand en ontploffen, dus je krijgt kettingreacties. Heb je de bazooka eenmaal gevonden, dan verkoopt Ammu-Piet er raketten voor.
- **Overrijden in plaats van duwen**: rij je met snelheid op voetgangers en agenten af, dan gaan ze eronder in plaats van dat je ze voor je uit duwt. Voetgangers en agenten lopen niet meer door elkaar of door jou heen en lopen na ongeveer drie seconden om een obstakel heen.
- **Echte aanrijdingen**: auto's botsen op hun werkelijke vorm (neus, flank, achterkant) in plaats van op een cirkel, dus ze rijden niet meer 'in' elkaar. Bij een half overlappende aanrijding glijden ze langs elkaar. Verkeer wordt opzij geschoven en veert terug.
- **Verkeer loopt niet meer vast**: tegenliggers blokkeren elkaar niet meer en een file lost vanzelf op (een voetganger stapt opzij, auto's die elkaar blokkeren rijden na een paar seconden door). Staat jouw auto te lang in de weg, dan zet de bestuurder zijn auto een stukje achteruit.
- **De Neef van Gekke Ahmet** heet de eettent in Tilly (zelfde menu, ander gezicht). In Eindje blijft het Gekke Ahmet 040.
- **Telefoonbediening per situatie**: te voet zie je alleen knoppen voor lopen, praten, slaan, wapen en springen. In een auto zie je remmen, radio en claxon, in de motor ook de wheelie en in de Droomkever ook VUUR.
- **Radio alleen in voertuigen**: te voet kun je de radio niet meer bedienen.
- **Randen (contourlijnen) staan permanent uit**: de optie is uit het pauzemenu gehaald; dat is een ontwerpkeuze van de ontwikkelaar. De code ondersteunt het nog (`R.outline` in `js/r3d.js`), maar het staat altijd uit, ook als er nog een oude voorkeur in de browser staat.
- **Ronde poppetjes in Family-Guy-stijl**: iets groter (maar niet zo groot als eerst), met een groot hoofd, kin, grote witte ogen met pupillen, een peervormig lijf en korte stevige benen. De armen zitten nu echt aan de schouders vast. De held draagt weer een **hoodie met dikke capuchon** (capuchon op of af, buikzak, trekkoordjes, boorden). Boze burgers, agenten en boeven zien er ook echt boos uit: rood hoofd, schuine wenkbrauwen en open mond. Bange burgers hebben een O-mond en grotere ogen. Kapsels en uiterlijk verschillen nu ook tussen mannen en vrouwen.
- **Schoppen onder de kont**: de trap (stoot, stoot, trap) is nu een echte trap onder de kont: het slachtoffer krijgt een zetje, buigt voorover met zwaaiende armen, hupst weg en kijkt bang. De **Boston crab** is opnieuw gemaakt (slachtoffer met zijn gezicht naar beneden, benen omgevouwen, jij staat gespreid boven hem en trekt aan zijn enkels).
- **Burgers en agenten slaan zichtbaar terug**: stoot of trap, precies op het moment dat jij schade krijgt (dus niet meer alleen een witte flits).
- **Geluid van klappen en pijn**: het oude 'oink'-geluid is eruit. In plaats daarvan klinken een **slag** (vuist), een **klap** (open hand), een trap, een schot, overrijden en verbranden allemaal anders, met drie of meer varianten per soort die elkaar afwisselen. Mannen en vrouwen (burgers, agenten) schreeuwen met een mannen- of vrouwenstem, en de held met een mannenstem. Sinds ronde 10 klinken schoten en doden realistischer: een kogel in het lijf is een dof, nat inslaggeluid; wie geraakt wordt kreunt kort en geperst (geen blije 'oink' meer); wie wordt aangereden schrikt met een korte gil die door de klap wordt afgekapt, gevolgd door een zware dreun en een lichaam dat neerkomt; wie brandt krijst ruw en hees; wie doodgaat zucht een laatste kreun en valt dof op de grond (ook als de held zelf neergaat).
- **Nieuwe lettertypen**: een pixel-lettertype in de stijl van de oude GTA-games: *Jersey 15* (tekst, menu's en knoppen) en *Jersey 10* (grote titels, het geldbedrag, KO/AANGEHOUDEN). Alleen het titelplaatje op het startscherm is ongewijzigd (SIL Open Font License, bestanden en licentie in `fonts/`, werkt ook offline). De spraakbellen en de letters op borden in de wereld hebben hun eigen pixelletters en zijn niet veranderd.
- **Radiovolume**: harder en zachter met `+` en `−` (in de auto), met knopjes naast de radionaam, met ♪+ en ♪− op de telefoon en met een schuif in het Radio-paneel. De stand wordt onthouden. Het volume geldt voor de radio; de losse geluiden blijven hetzelfde.
- **Garagebox in elke stad** (De Kets bij je huis, Tilly en Eindje naast het station): rij met een auto naar de garagedeur en druk op ACTIE om hem te stallen (stond er al een auto, dan wissel je). Te voet haal je hem er weer uit, gratis gerepareerd. In elke garage past één voertuig, ook zeldzame zoals de Droomkever en de verrookte hovercraft (die staan dan niet nog eens buiten). Alles wordt bewaard in je savegame. De garage wordt uitgelegd in missie 2 (*Gordijnen Dicht*): je steelt de sportwagen van de buurman en zet hem in je garagebox. Op de minimap staat de garagebox altijd als blauw vierkantje met een G, en de eerste keer dat je in een stad in de buurt komt verschijnt een korte tip.
- **Tractor en slepen**: met de Ouwe Mesttrekker kun je een stilstaand voertuig aanhaken (achteruit tegen de trekhaak, dan ACTIE). Er verschijnt een tekst in beeld ('Druk op E om aan te koppelen: …', op de telefoon staat er de naam van de knop: KOPPEL) en ook een poppetje kun je meeslepen (dat vindt hij niet leuk). Het blijft via een trekstang vastzitten en volgt het spoor van de tractor zoals een echte aanhanger (de wielen volgen, het scheef staan trekt recht), ook achteruit, tot je met ACTIE weer loskoppelt. Daar hoort een nieuwe missie bij: **Sleep Het Weg** (Gerrie Gordijn, tussen *IJsco-Run* en *Tilly Roept*). Oudere savegames worden daarvoor automatisch bijgewerkt.
- **Foutje met de sterren verholpen**: de eerste ster van je wanted-niveau stond altijd (spook)geel; dat klopt nu.
- **Vechten zonder wapen**: sla je snel achter elkaar raak, dan wordt het een combo: stoot, stoot, trap, stoot, hoge trap, en bij een nog langere reeks pak je degene die vlakbij staat in een **Boston crab** (benen omhoog, hij tikt af). Alleen de eerste klap telt vol, de rest van de combo maakt het slachtoffer niet af; na de crab houdt hij een restje leven over, strompelt weg en wil niets meer van je weten. Mist een klap, dan begint de combo opnieuw. Houd je de slaan-knop ingedrukt, dan loopt de combo vanzelf door.
- **Aan de oren trekken**: houd `G` (of de OOR-knop) ingedrukt vlak bij iemand en je grijpt hem bij het oor. Zolang je vasthoudt blijft hij staan waar je hem hebt, en als je loopt sleep je hem mee (je loopt dan iets langzamer). Laat je los, dan roept hij 'Au, vuile kutlul!' en gaat er meestal vandoor; soms komt hij terug om te vechten. Politie en andere mensen die het zien, vinden dat uiteraard geen mooi gezicht.
- **Sterren blijven staan** als het erop aankomt: met 2 sterren of meer haal je ze niet kwijt door met de trein te reizen of thuis te slapen (bij 1 ster wel). Rij je weg of verstop je.
- **Voertuigen kunnen niet meer in elkaar rijden**: alle voertuigen zijn massief voor elkaar, ook de motor, bussen en politieauto's. Bij kruispunten gaat er steeds één richting tegelijk, voertuigen worden niet meer op de weg of op elkaar geplaatst als ze verschijnen of er een auto wordt gezet, en een auto die toch klem raakt, rijdt weg of verdwijnt buiten beeld.
- **Ronde poppetjes**: de poppetjes zijn opnieuw opgebouwd uit ronde vormen in plaats van blokken: ovaal hoofd met neus en oren, getailleerd lijf, armen met schouder, elleboog en hand, benen met knie en schoen. Wapens (pistool, uzi, shotgun, bazooka, klapperjonko) zijn losse voorwerpen die in de hand worden gehouden, in plaats van één vorm met de arm. Haar en hoofddeksels volgen de ronde vorm van het hoofd. De poppetjes zijn bovendien weer kleiner ten opzichte van auto's en huizen (ongeveer 14% kleiner dan in de vorige versie). In drukke straten schakelt het spel automatisch naar een zuinigere detailstand per persoon. Gekke Ahmet heeft kort zwart haar en geen muts. Ga je KO, dan blijft je held op de grond liggen tijdens het KO-scherm.
- **Ronde wielen en zachtere voertuigen**: alle voertuigen hebben nu ronde banden met velgen en naaf (ook de scooter), en de carrosserie van auto's, bestelwagens, bus, trekker en hovercrafts heeft afgeronde hoeken en een afgeschuinde bovenrand. Afmetingen en botsingen zijn gelijk gebleven.
- **Derde-persoonscamera tegen een muur**: staat je held met de rug tegen een muur of voorwerp (bijvoorbeeld na een respawn), dan schuift de camera omhoog en dichterbij in plaats van in je held of in de muur te belanden. Je ziet hem dan van bovenaf, op normale grootte.
- **Kleinigheden**: de missie heet nu **Tilly Roept**, de held zegt 'Ik pak je bij je oor' als hij iemand bij het oor grijpt, een kogel die iemand raakt klinkt nu als een doffe dreun in plaats van een flitsend geluid, stenen voetstappen zijn zachter en klinken als echte stappen (hak-tik, teen-tik), en gras is nog iets zachter.
- **Het pauzemenu** heeft een vaste breedte (ook met 'third-person') en past op een telefoon in landschap zonder scrollen. De menuknop op de telefoon werkt nu ook als je het menu eerder hebt gesloten of even naar een andere app bent geweest. De volledig-scherm-knop zit nu in het pauzemenu in plaats van naast de pauzeknop. De melding 'sleep vanaf de bovenkant...' die daarna even verschijnt, komt van Chrome zelf: een website kan die niet verbergen of inkorten.
- **Geluid**: vogels en krekels zijn veel zachter en minder schel, grasstappen en het roken van junks zijn veel zachter, en in een voertuig zijn alle losse geluiden ongeveer de helft zachter ten opzichte van de radio en de motor.
- **Camera**: standaard kijk je recht van boven-achter (dat speelt het prettigst). In het pauzemenu wissel je met de knop **Camera** tussen *recht*, *schuin* en **third-person**; de keuze wordt onthouden.
  - **Third-person** zet de camera laag achter je personage of voertuig. De camera draait mee: in een auto volgt hij de neus (met een beetje vertraging, dus je ziet hem driften), te voet draait hij mee in de richting waarin je loopt (achteruit lopen draait de camera niet). De besturing is relatief aan de camera. Op de telefoon werkt de joystick in een voertuig dan als stuur en gas (omhoog = gas, omlaag = rem/achteruit, links/rechts = sturen). De camera schuift niet door gebouwen en bomen heen, er is een lucht met mist, en de minikaart draait mee zodat 'omhoog' altijd vooruit is.
- **Gekke Ahmet** begroet iedereen met 'Hey vuile kutjonge' en noemt nooit iemand bij naam, in zijn missie en in de eettent.
- **Een organischere wereld**: naast het wegenraster liggen kronkelwegen door de open stukken (zand, parkeerterreinen, parken) en bochtige paden in de parken. Bochtwegen zijn alleen voor jou en de hovercraft: het verkeer blijft op het raster.
- **Junks**: sjofele types die door de stad schuifelen en je om geld vragen, of met een crackpijp op de grond zitten. Eén van hen, Impresario Ivo, zit in missie 6 bij het decor-busje en weet meer dan hij wil.
- **Wegwijzers en plaatsnaamborden**: bij de stadsingangen en hier en daar langs de weg staan borden voor Tilly, De Kets en Eindje.
- **De verrookte hovercraft**: een groene hovercraft met een wietplant op het dak en rook uit de ramen. Hij zweeft ook over water (te vinden in Tilly, aan de gracht achter Snip en Snap). Bij 5 sterren komen er politie-hovercrafts achter je aan, ook over het water.
- **Claxons**: auto's toeteren alleen nog als het ertoe doet: als jij in de weg staat, bij een bijna-aanrijding of af en toe bij een file in je buurt. Nooit meer een koor van toeters.
- **Auto's zijn massief**: te voet loop je niet meer door auto's heen. Je kunt op het dak springen, er op staan, eroverheen lopen en meerijden (voor lange auto's kun je ook bij de neus of staart instappen).
- **Slippen**: remmen + sturen (Spatie of Shift) laat de auto uitbreken (handremslip), bij vol gas een scherpe bocht in glijdt hij ook. Je krijgt bandensporen op het wegdek, bandenrook en gekrijs. De politie drijft zelf ook door de bochten.
- **Slimmere politie**: politieauto's, politie-hovercrafts en agenten te voet zoeken de weg om gebouwen en andere obstakels heen (kostenveld + zichtlijn) en blijven niet meer tegen een muur bonken als jij stilstaat. Zit er een auto toch vast, dan zet hij achteruit en probeert het opnieuw.
- **Rook van een beschadigde auto** is nu grijs: lichtgrijs bij lichte schade, steeds donkerder bij zware schade (3-cijferige kleurcodes werden in de 3D-weergave verkeerd gelezen en kleurden blauw, dat is overal opgelost).
- **Eettent Gekke Ahmet** (voorheen De Vette Hap) met de verhaallijn rond de vergeelde dürüm döners (missie 1: *Dürüm Speciaal*).
- **Radio Arge.**: staat standaard aan in elke auto. Met `R` wissel je niet van zender maar van nummer. Een mix van oude tracks (Vin Arge), nieuwe tracks (Arge.) en onuitgebrachte tracks die je alleen hoort als je het verborgen cassettebandje in de stad vindt (easter eggs voor echte fans). Het pauzemenu heeft een Radio Arge.-scherm met de tracklijst.
- Nieuwe geluidsmotor (`js/audio.js`): alle geluiden worden procedureel gegenereerd en vooraf gerenderd, zonder compressor die ruis oppompt. Er is een doorlopend geluidsbeeld: motoren per autotype, voetstappen per ondergrond, wind, verkeer, vogels, honden, kerkklokken en verre sirenes, en een dempend filter tijdens een trip.
- Schuine camera (38°) met donkere contourlijnen om gebouwen, bomen, auto's en personages. Het titelscherm toont een laagvliegende vogelcamera door een straat van De Kets.
- De wereld wordt in 3D getekend, maar op ongeveer 640×360 pixels gerenderd en pixelig opgeschaald (dat is de pixel-look). De oude 'Retro 2D'-weergave is uit het spel gehaald: er is geen Beeld-knop of `?gfx=2d` meer.
- Pixel-art titelscherm, wordmerk en Arge.-logo (`assets/*.png`); de originele SVG staat er nog bij.
- Automatisch opslaan in de browser (`localStorage`), ook bij slapen thuis.

Alle personages zijn verzonnen. Overeenkomsten met bestaande personen berusten op toeval.

- **Besturing-scherm opgeruimd**: drie tabbladen (*Te voet*, *In het voertuig*, *Op je telefoon*) met duidelijke toetsplaatjes links en de uitleg rechts. Je opent het met de Besturing-knop; op een telefoon begint het bij het tabblad voor de telefoon.
- **KO- en AANGEHOUDEN-scherm** hebben meer ruimte tussen titel en tekst.
- **Plaatsnaamborden** bij de stadsingangen hangen hoger (auto's rijden eronder door, het bord mag over de weg hangen) en hebben één paal, op het trottoir. Er staat geen paal meer op de weg.
- **Kogels** zijn kleine echte kogeltjes met een vlammetje erachter in plaats van gele bolletjes.
- **Kap van de held** bestaat nu uit één doorlopend stuk. **Monden en kinnen** zijn duidelijker (lach, grijns met tanden, 'o', platte mond, grijns, volle lippen) en sommige mannen hebben een snor (dun, dik, walrus of manchet).
- **Klapperjonko** ziet eruit als een kegelvormige joint met gloeiend uiteinde en rook, tussen de vingers schuin omhoog (held en personages).
- **Wanted-sterren**: eenvoudige sterren (donkergrijs of glanzend geel) met een simpele zwarte rand.
- **Derde-persoonscamera boven water** (hovercraft) blijft op normale hoogte in plaats van bovenaf te kijken.
- **Vergeelde Dürüm Döner (wapen)**: wie alle 10 dürüm döners van één stad heeft gevonden krijgt naast de $1000 ook dit melee-wapen: een bewaard, keihard geworden exemplaar waarmee je als met een knuppel zwaait (bereik en klap zijn groter dan met je vuisten). Het is nergens te koop, blijft ook na een arrestatie in je bezit en staat in de wapenwissel (`Q`). Spelers die de bonus al hadden, krijgen het wapen automatisch.
- **Ouwe Mesttrekker**: de trekker heet overal zo (eerder Scheve Mesttrekker).

## Online zetten

### 1. GitHub

1. Maak op github.com een nieuwe, lege repository (bijvoorbeeld `gtarge`).
2. In deze map:
   ```bash
   git init
   git add .
   git commit -m "GTArge"
   git branch -M main
   git remote add origin https://github.com/JOUW-NAAM/gtarge.git
   git push -u origin main
   ```
   Of sleep alle bestanden in de GitHub-webinterface via **Add file → Upload files**.

### 2. Netlify

**Optie A: slepen (snelst).** Ga naar <https://app.netlify.com/drop> en sleep de hele map `GTArge` erop. Je krijgt meteen een URL.

**Optie B: koppelen aan GitHub (aanrader, dan is elke push automatisch live).**
1. Netlify → **Add new site → Import an existing project → GitHub** en kies je repository.
2. *Build command*: leeg laten. *Publish directory*: `.` (staat al goed in `netlify.toml`).
3. **Deploy**.

**Mooie URL:** Netlify → *Site configuration → Change site name* → bijvoorbeeld `gtarge` geeft `https://gtarge.netlify.app`. Een eigen domein kan onder *Domain management*.

### Alternatief: GitHub Pages

Repository → *Settings → Pages* → *Deploy from a branch* → `main` / `/ (root)`. Het bestand `.nojekyll` staat er al in.

## Aanpassen

| Wat | Waar |
|---|---|
| Missies, dialogen, grappen, namen van personages | `js/content.js` |
| Winkels en hun producten | `js/ui.js` (functie `items`) |
| Kaarten (straten, gebouwen, waar winkels staan) | `js/maps.js` (bovenaan `CITIES`) |
| Auto's (snelheid, grip) | `js/sprites.js` (`GT.CARS`) |
| Politie, wanted-niveaus, wapens | `js/game.js` |
| Radio Arge.: tracks toevoegen of verplaatsen, cassettes verstoppen | `js/tracks.js` (en de bandjes zelf: `js/radio.js`) |
| Geluidseffecten, motor, sirene, rap-beat, ambiance | `js/audio.js` |
| Springen, Crackschuur-spullen, trip, klapperjonko, droomauto | `js/extras.js` |
| 3D-weergave (belichting, gebouwen, auto's, personages) | `js/r3d*.js` |
| Kleuren en HUD | `style.css` |
| Logo van de ontwikkelaar | `assets/arge-logo.svg` (origineel bestand, ongewijzigd) |

De naam van de hoofdpersoon staat als tekst in `js/content.js` en `js/ui.js` en is met zoeken-en-vervangen aan te passen.

## Technisch

Puur statisch: `index.html`, `style.css`, `manifest.webmanifest`, `sw.js` (offline), en de scripts in `js/`. Geen build en geen server nodig voor het spel zelf (de muziek speelt wel alleen via http(s), dus gebruik `python3 -m http.server` of Netlify; direct vanuit `file://` zwijgt de radio-overgang soms).

- **three.js** (r159, MIT-licentie) staat meegeleverd in `js/vendor/` (`three.min.js`, licentie in `three.LICENSE.txt`). Alle gebouwen, auto's en personages worden in code opgebouwd uit simpele vormen (blokken, cilinders en bollen); er zijn geen 3D-modellen of afbeeldingen nodig (alleen de logo's, het lettertype en de muziek).
- Zonder WebGL (of als de grafische context verloren gaat) valt het spel stilletjes terug op een eenvoudige vlakke noodweergave, zodat het niet vastloopt. Daar is geen keuze meer voor.
- **Muziek** staat in `assets/music/` (7 mp3-bestanden, samen ongeveer 18 MB). Let op: alles wat in de map staat is voor iedereen te downloaden die de site opent. 'Onuitgebracht' is dus alleen een spelmechanisme (een slot in het spel), geen beveiliging. Wil je een nummer echt geheimhouden, zet het dan niet online.
- De onuitgebrachte nummers zijn teruggebracht naar 128 kbps mp3; de overige tracks zijn ongewijzigd (alleen omslag/metadata verwijderd). Het volume van alle tracks is bijgesteld naar dezelfde luidheid (zie `gain` in `js/tracks.js`).
- Getest in Chrome (desktop en mobiele emulatie met aanraakbediening); gebruikt alleen standaard webtechniek (WebGL, Web Audio, pointer events), dus andere moderne browsers horen ook te werken. Op oudere telefoons kan de 3D-weergave zwaar zijn; de contourlijnen (die extra rekenwerk kosten) staan daarom altijd uit.

## Nieuw nummer aan Radio Arge. toevoegen

1. Zet het mp3-bestand in `assets/music/`.
2. Voeg in `js/tracks.js` een regel toe met `id`, `file`, `title`, `artist` en `cat` (`'oud'`, `'nieuw'` of `'onuitgebracht'`). Met `gain` (in dB) stel je het volume bij.
3. Een onuitgebracht nummer krijgt daarnaast `unlock: { city, anchor:[tegelx, tegely], hint }`: op die plek in die stad (de dichtstbijzijnde grasstrook of strand) ligt het bandje.
4. Voeg het bestand toe aan de lijst in `sw.js` alleen als je het wilt laten cachen (standaard niet).
