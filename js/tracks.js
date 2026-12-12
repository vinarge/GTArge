/* GTArge - Radio Arge.: de tracklijst.
   Nieuw nummer toevoegen: zet het mp3-bestand in assets/music/ en voeg hieronder een regel toe.
   - cat:  'oud'  = oude tracks (uitgebracht als Vin Arge)
           'nieuw' = nieuwere tracks (Arge.)
           'onuitgebracht' = unreleased: speelt pas nadat de speler het verborgen cassettebandje heeft gevonden
   - gain: bijstelling in dB zodat alle nummers even hard klinken (gemeten, doel -16 LUFS)
   - unlock: alleen voor 'onuitgebracht': { city, anchor:[tx,ty] (tegel waar het bandje ongeveer ligt), hint } */
(function () {
  const GT = window.GT;
  GT.TRACKS = [
    { id: 'duf', file: 'assets/music/vinarge-duf.mp3', title: 'Duf', artist: 'Vin Arge', cat: 'oud', gain: -5.5 },
    { id: 'capriolen', file: 'assets/music/vinarge-capriolen.mp3', title: 'Capriolen', artist: 'Vin Arge', cat: 'oud', gain: -4.1 },
    { id: 'hellingproef', file: 'assets/music/vinarge-hellingproef.mp3', title: 'Hellingproef', artist: 'Vin Arge', cat: 'oud', gain: -8.3 },
    { id: 'alles-anders', file: 'assets/music/arge-alles-anders.mp3', title: 'Alles Anders', artist: 'Arge.', cat: 'nieuw', gain: -6.3 },
    { id: 'en-ik-move', file: 'assets/music/arge-en-ik-move.mp3', title: 'En Ik Move', artist: 'Arge.', cat: 'nieuw', gain: -6.4 },
    {
      id: 'nakketikkers', file: 'assets/music/arge-nakketikkers-schets9.mp3', title: 'Nakketikkers (schets 9)', artist: 'Vin Arge', cat: 'onuitgebracht', gain: 1.9,
      unlock: { city: 'kets', anchor: [84, 32], hint: 'Een bandje ligt ergens in De Kets, ver van de weg, bij het water in het oosten.' },
    },
    {
      id: 'weetnietwat', file: 'assets/music/arge-weetnietwat-schets31.mp3', title: 'Weetnietwat (schets 31)', artist: 'Vin Arge', cat: 'onuitgebracht', gain: 3.2,
      unlock: { city: 'eindje', anchor: [10, 50], hint: 'Een bandje ligt op een rustig grasveldje in het westen van Eindje, ver van de drukte.' },
    },
  ];
  GT.TRACK_TAG = { oud: 'OUD', nieuw: 'NIEUW', onuitgebracht: 'ONUITGEBRACHT' };
})();
