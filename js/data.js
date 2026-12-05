// Datos fijos: equipos ficticios, nombres, atributos y reglas del convenio (CBA) simplificadas.
(function (G) {
  const N = G.NBA = G.NBA || {};

  // Equipos ficticios en ciudades reales. pop = mercado en millones.
  N.TEAMS = [
    ['Boston', 'Mariners', 'BOS', 'E', 'Atlántico', 4.9],
    ['Brooklyn', 'Bridges', 'BKN', 'E', 'Atlántico', 9.0],
    ['Nueva York', 'Empire', 'NYE', 'E', 'Atlántico', 11.0],
    ['Filadelfia', 'Founders', 'PHI', 'E', 'Atlántico', 6.2],
    ['Toronto', 'Lynx', 'TOR', 'E', 'Atlántico', 6.4],
    ['Chicago', 'Wind', 'CHI', 'E', 'Central', 9.4],
    ['Cleveland', 'Ironmen', 'CLE', 'E', 'Central', 2.0],
    ['Detroit', 'Engines', 'DET', 'E', 'Central', 4.3],
    ['Indianápolis', 'Racers', 'IND', 'E', 'Central', 2.1],
    ['Milwaukee', 'Huskies', 'MIL', 'E', 'Central', 1.6],
    ['Atlanta', 'Peaches', 'ATL', 'E', 'Sureste', 6.1],
    ['Charlotte', 'Monarchs', 'CHA', 'E', 'Sureste', 2.7],
    ['Miami', 'Tides', 'MIA', 'E', 'Sureste', 6.1],
    ['Orlando', 'Comets', 'ORL', 'E', 'Sureste', 2.7],
    ['Washington', 'Eagles', 'WAS', 'E', 'Sureste', 6.3],
    ['Denver', 'Peaks', 'DEN', 'W', 'Noroeste', 3.0],
    ['Minneapolis', 'Frost', 'MIN', 'W', 'Noroeste', 3.7],
    ['Oklahoma City', 'Storm', 'OKC', 'W', 'Noroeste', 1.4],
    ['Portland', 'Pioneers', 'POR', 'W', 'Noroeste', 2.5],
    ['Salt Lake', 'Canyons', 'SLC', 'W', 'Noroeste', 1.3],
    ['San Francisco', 'Fog', 'SFO', 'W', 'Pacífico', 4.7],
    ['Los Ángeles', 'Stars', 'LAS', 'W', 'Pacífico', 6.6],
    ['Los Ángeles', 'Waves', 'LAW', 'W', 'Pacífico', 6.6],
    ['Phoenix', 'Scorpions', 'PHX', 'W', 'Pacífico', 4.9],
    ['Sacramento', 'Gold', 'SAC', 'W', 'Pacífico', 2.4],
    ['Dallas', 'Mustangs', 'DAL', 'W', 'Suroeste', 7.6],
    ['Houston', 'Orbit', 'HOU', 'W', 'Suroeste', 7.1],
    ['Memphis', 'Blues', 'MEM', 'W', 'Suroeste', 1.3],
    ['Nueva Orleans', 'Krewe', 'NOK', 'W', 'Suroeste', 1.3],
    ['San Antonio', 'Vaqueros', 'SAV', 'W', 'Suroeste', 2.6]
  ];

  N.FIRST = ('James Marcus Tyrese Jalen DeAndre Malik Isaiah Jordan Darius Andre Cameron Devin Trey Kevin Brandon Jaylen Chris Anthony Josh Caleb Elijah Noah Miles Xavier Terrell Dante Corey Rashad Quentin Desmond Tobias Reggie Cole Austin Tyler Zion Amari Keon Jamal Derrick ' +
    'Luka Nikola Bogdan Domas Jonas Goran Dario Marko Vasilije Aleksej Giannis Thanasis Rudy Evan Victor Bilal Killian Sergio Pau Juancho Santi Usman Joel Pascal Serge Bismack Josh Shai Andrew RJ Dillon ' +
    'Lauri Franz Moritz Dennis Alperen Furkan Kristaps Davis Hugo Iñaki Lorenzo Mateo Bruno Facundo Gabriel Thiago Yuki Rui Kai Kobe Olivier Theo Adem Oumar Mamadou').split(' ');
  N.LAST = ('Johnson Williams Brown Jones Davis Miller Wilson Moore Taylor Thomas Jackson White Harris Martin Thompson Robinson Clark Lewis Walker Hall Allen Young King Wright Hill Green Adams Baker Nelson Carter Mitchell Roberts Turner Phillips Campbell Parker Evans Edwards Collins Stewart ' +
    'Morris Rogers Reed Cook Bell Murphy Bailey Cooper Richardson Cox Howard Ward Brooks Watson Sanders Price Bennett Wood Barnes Henderson Coleman Jenkins Perry Powell Long Patterson Hughes Washington Butler Simmons Foster Bryant ' +
    'Jovanović Petrović Marković Nikolić Đorđević Kovač Horvat Novak Papadopoulos Kostopoulos Lemaire Dubois Fournier Moreau Garnier Okafor Adeyemi Diallo Traoré Mensah Ndiaye Kamara Nwosu Diop Fernández Rodríguez Navarro Martínez García López ' +
    'Hernández Sánchez Romero Alonso Ruiz Ortega Rossi Bianchi Ferrari Schmidt Wagner Becker Hoffmann Lindqvist Virtanen Korhonen Şahin Yilmaz Kurt Watanabe Takeda Tanaka Kim Park Silva Santos Oliveira Costa Pereira Gomes').split(' ');

  // Combinaciones que coinciden con jugadores reales conocidos: nunca se generan
  N.NAME_BLOCK = new Set(('Anthony Davis|Anthony Edwards|Jaylen Brown|Jalen Green|Jalen Williams|Jalen Johnson|Franz Wagner|Moritz Wagner|Evan Fournier|' +
    'Josh Green|Josh Richardson|Josh Jackson|Josh Howard|Cameron Johnson|Cameron Thomas|Isaiah Thomas|Isaiah Stewart|Isaiah Jackson|Trey Murphy|' +
    'Brandon Miller|Caleb Martin|Kevin Martin|Kevin Johnson|Miles Turner|Derrick White|Derrick Jones|Derrick Coleman|Andre Miller|Tobias Harris|' +
    'Reggie Jackson|Reggie Miller|Jamal Murray|Marcus Morris|James Johnson|James Jones|Jordan Hill|Dennis Johnson|Sergio Rodríguez|Dillon Brooks|' +
    'Kai Jones|Kobe Brown|Lorenzo Brown|Darius Miller|Quentin Richardson|Devin Harris|Tyler Johnson|Elijah Hughes|Keon Johnson|Amari Bailey|' +
    'Chris Morris|Marcus Thompson|Anthony Parker|Kevin Edwards|Brandon Clarke|Jordan Clarkson|Malik Monk|Andre Roberson|Desmond Mason|' +
    'Stephen Curry|Seth Curry|Kevin Durant|James Harden|Paul George|Chris Paul|Kevin Love|Jimmy Butler|Damian Lillard|Kyrie Irving|Devin Booker|Donovan Mitchell|Trae Young|Jayson Tatum|Michael Jordan|Larry Bird|Tim Duncan|Kobe Bryant|Scottie Pippen|Karl Malone|John Stockton|Charles Barkley|Patrick Ewing|David Robinson|Kevin Garnett|Paul Pierce|Ray Allen|Dwight Howard|Tony Parker|Mike Conley|Kyle Lowry|Brook Lopez|Robin Lopez|Al Horford|Jrue Holiday|Aaron Gordon|Mikal Bridges|Miles Bridges|Klay Thompson|Tristan Thompson|Draymond Green|Danny Green|Jeff Green|Gerald Green|Gary Payton|Jason Kidd|Steve Nash|Dwyane Wade|Tyler Herro|Brandon Ingram|John Collins|Zach Collins|Jarrett Allen|Grant Williams|Robert Williams|Mark Williams|Patrick Williams|Lou Williams|Derrick Rose|Ben Simmons|Scottie Barnes|Harrison Barnes|Matt Barnes|Mike Miller|Bobby Portis|Kyle Kuzma|Richard Jefferson|Marcus Smart|Shawn Marion|Jason Richardson|Michael Porter|Gary Harris|Gary Trent|Tim Hardaway|Chris Webber|Grant Hill|Christian Wood|Christian Braun|Cole Anthony|Kemba Walker|Lonnie Walker|Jaren Jackson|Paul Reed|Josh Hart|Austin Reaves|Jordan Poole|Bradley Beal|LeBron James|Carmelo Anthony|Kevin McHale|Robert Parish|Dennis Rodman|Allen Iverson|Vince Carter|Tracy McGrady|Chris Bosh|Pau Gasol|Marc Gasol|Ricky Rubio|Rudy Fernández|Juan Hernangómez|Willy Hernangómez|Rudy Gobert|Nicolas Batum|Boris Diaw|Joakim Noah|Victor Wembanyama|Nikola Jokić|Nikola Vučević|Bogdan Bogdanović|Bojan Bogdanović|Luka Dončić|Goran Dragić|Dario Šarić|Ivica Zubac|Domantas Sabonis|Arvydas Sabonis|Jonas Valančiūnas|Kristaps Porziņģis|Davis Bertāns|Lauri Markkanen|Dirk Nowitzki|Dennis Schröder|Daniel Theis|Giannis Antetokounmpo|Joel Embiid|Pascal Siakam|Hakeem Olajuwon|Josh Giddey|Ben Simmons|Patty Mills|Joe Ingles|Andrew Bogut|Shai Gilgeous-Alexander|Jamal Murray|Andrew Wiggins|RJ Barrett|Dillon Brooks|Kelly Olynyk|Tristan Thompson|Manu Ginóbili|Luis Scola|Andrés Nocioni|Facundo Campazzo|Leandro Barbosa|Nenê Hilário|Anderson Varejão|Yuta Watanabe|Rui Hachimura|Alperen Şengün|Hedo Türkoğlu|Cedi Osman|Enes Kanter|Danilo Gallinari|Marco Belinelli|Andrea Bargnani|Tomáš Satoranský|Jan Veselý|Toni Kukoč|Dražen Petrović|Vlade Divac|Peja Stojaković|Serge Ibaka|Joel Embiid|Luol Deng|Mike James|Anthony Brown|Jaylen Adams|Kevin Porter|Bam Adebayo|Precious Achiuwa|Josh Okogie|Al-Farouq Aminu|Chimezie Metu|Jordan Nwora|Jalen Brunson|Jalen Suggs|Jalen Duren|Jalen Smith|Tyrese Maxey|Tyrese Haliburton|Zion Williamson|Ja Morant|De\'Aaron Fox|Kevin Knox|Kevin Huerter|Russell Westbrook|Joe Harris|Joe Johnson|Marcus Camby|Paul Millsap|David West|David Lee|Kevin Willis|Robert Horry|Larry Johnson|Eddie Jones|Mark Jackson|Stephen Jackson|Glen Rice|Ben Wallace|Rasheed Wallace|Gerald Wallace|John Wall|Chris Mullin|Anthony Mason|Mark Price|Terry Porter|Michael Cooper|James Worthy|Byron Scott|Steve Kerr|Derek Fisher|Brian Scalabrine|Jason Terry|Jason Williams|Jamal Crawford|Andre Drummond|Andre Iguodala|Derrick Favors|Eric Gordon|Ben Gordon|Brandon Jennings|Tyreke Evans|Kevin Garnett|Rajon Rondo|Kenyon Martin|Antoine Walker|Jerry West|Bill Russell|Wilt Chamberlain|Julius Erving|Moses Malone|Elgin Baylor|Oscar Robertson|George Gervin|Clyde Drexler|Dominique Wilkins|Isiah Thomas|Joe Dumars|Kevin Johnson|Tom Chambers|Mitch Richmond|Chris Jackson|Brian Grant|Michael Finley|Antawn Jamison|Shawn Kemp|Jason Collins|Nick Collison|Kyle Anderson|Ryan Anderson|Justin Anderson|Jordan Clarkson|Jordan Bell|Jordan Crawford|Mike Bibby|Mike Dunleavy|Mike Scott|Tony Allen|Tony Snell|Tony Wroten|Kelly Oubre|Jerami Grant|Jerian Grant|Horace Grant|Harvey Grant|Brian Shaw|Sam Cassell|Sam Perkins|Kendrick Perkins|Jalen Rose|Malik Rose|Mark Aguirre|Danny Ainge|Danny Manning|Danny Granger|Chris Kaman|Chris Duhon|Steve Francis|Steve Smith|Kenny Smith|Josh Smith|Joe Smith|Dennis Smith|Jabari Parker|Tony Parker|Anthony Parker|Ryan Hollins|Ryan Arcidiacono|Ryan Rollins|Tyler Hansbrough|Tyler Zeller|Cody Zeller|Kevin Garnett|Kevin Ollie|Kevin Duckworth|James Wiseman|James Posey|James Ennis|Aaron Brooks|Aaron Holiday|Aaron Nesmith|Justin Holiday|Josh Christopher|Michael Carter|Michael Beasley|Michael Redd|Michael Kidd|Brandon Roy|Brandon Knight|Brandon Bass|Brandon Clarke|Jeff Teague|Jeff Hornacek|Jeff Withey|Mike Muscala|Kevin Seraphin|Evan Turner|Evan Mobley|Isaac Okoro|Josh Jackson').split('|'));
  N.ATTRS = [
    ['ins', 'Tiro interior', 'Ata'], ['mid', 'Media distancia', 'Ata'], ['tp', 'Triple', 'Ata'], ['ft', 'Tiro libre', 'Ata'],
    ['pas', 'Pase', 'Ata'], ['hdl', 'Manejo de balón', 'Ata'], ['iq', 'Visión de juego', 'Men'],
    ['oreb', 'Rebote ofensivo', 'Fís'], ['dreb', 'Rebote defensivo', 'Def'],
    ['pdef', 'Defensa perímetro', 'Def'], ['idef', 'Defensa interior', 'Def'], ['stl', 'Robo', 'Def'], ['blk', 'Tapón', 'Def'],
    ['ath', 'Atletismo', 'Fís'], ['end', 'Resistencia', 'Fís']
  ];
  N.ATTR_GROUPS = [
    ['Ataque', ['ins', 'mid', 'tp', 'ft', 'pas', 'hdl']],
    ['Defensa', ['pdef', 'idef', 'stl', 'blk', 'dreb']],
    ['Físico y mental', ['ath', 'end', 'oreb', 'iq']]
  ];
  N.ATTR_NAME = Object.fromEntries(N.ATTRS.map(a => [a[0], a[1]]));

  N.POS = ['B', 'E', 'A', 'AP', 'P'];
  N.POS_NAME = { B: 'Base', E: 'Escolta', A: 'Alero', AP: 'Ala-pívot', P: 'Pívot' };
  N.PROFILE = {
    B: { ins: -1, mid: 0, tp: 1, ft: 1, pas: 4, hdl: 4, iq: 1, oreb: -4, dreb: -3, pdef: 1, idef: -3, stl: 1, blk: -4, ath: 1, end: 1 },
    E: { ins: 0, mid: 2, tp: 3, ft: 1, pas: 0, hdl: 2, iq: 0, oreb: -3, dreb: -2, pdef: 1, idef: -2, stl: 1, blk: -3, ath: 1, end: 1 },
    A: { ins: 1, mid: 1, tp: 1, ft: 0, pas: -1, hdl: 0, iq: 0, oreb: -1, dreb: 0, pdef: 1, idef: 0, stl: 0, blk: -1, ath: 1, end: 0 },
    AP: { ins: 2, mid: 0, tp: -1, ft: -1, pas: -2, hdl: -2, iq: 0, oreb: 2, dreb: 3, pdef: -1, idef: 2, stl: -1, blk: 1, ath: 0, end: 0 },
    P: { ins: 3, mid: -2, tp: -4, ft: -2, pas: -2, hdl: -4, iq: 0, oreb: 4, dreb: 4, pdef: -2, idef: 4, stl: -2, blk: 4, ath: 0, end: -1 }
  };
  N.HEIGHT = { B: [183, 193], E: [190, 198], A: [197, 206], AP: [203, 211], P: [208, 222] };
  N.OVR_W = {
    B: { ins: 1, mid: 1, tp: 1.5, ft: .3, pas: 2, hdl: 2, iq: 1.5, oreb: .2, dreb: .4, pdef: 1.2, idef: .3, stl: .8, blk: .2, ath: 1, end: .4 },
    E: { ins: 1, mid: 1.2, tp: 2, ft: .3, pas: 1, hdl: 1.3, iq: 1.2, oreb: .3, dreb: .5, pdef: 1.3, idef: .3, stl: .8, blk: .3, ath: 1.1, end: .4 },
    A: { ins: 1.2, mid: 1, tp: 1.6, ft: .3, pas: .9, hdl: 1, iq: 1.2, oreb: .5, dreb: .8, pdef: 1.3, idef: .7, stl: .7, blk: .5, ath: 1.2, end: .4 },
    AP: { ins: 1.5, mid: .9, tp: 1, ft: .3, pas: .7, hdl: .6, iq: 1.1, oreb: 1, dreb: 1.3, pdef: .8, idef: 1.3, stl: .5, blk: .9, ath: 1.1, end: .4 },
    P: { ins: 1.7, mid: .5, tp: .5, ft: .3, pas: .6, hdl: .3, iq: 1, oreb: 1.3, dreb: 1.6, pdef: .5, idef: 1.8, stl: .4, blk: 1.4, ath: 1, end: .4 }
  };

  // Convenio colectivo (valores aproximados de la temporada 2026-27, en miles de $).
  N.BASE_SEASON = 2026;
  N.CBA = {
    cap: 165000, tax: 201000, apron1: 209000, apron2: 222000, growth: 0.06,
    minFloor: 0.90, // suelo salarial: 90% del tope
    maxPct: [0.25, 0.30, 0.35], // máximos por experiencia: 0-6, 7-9, 10+ años
    mleNT: 0.0855, mleT: 0.0347, mleRoom: 0.0534, // excepciones como % del tope
    minBase: 1270, minTop: 3630, // mínimo por experiencia (0 → 10+ años), escala con el tope
    rosterMax: 15, rosterMin: 13, offseasonMax: 21,
    tradeDeadlinePct: 0.6,
    taxRates: [1.5, 1.75, 2.5, 3.25], // por cada tramo de 5M sobre el umbral; +0.5 por tramo adicional
    lottery: [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5],
    tvMoney: 160000
  };

  N.STRAT = {
    pace: [['lento', 'Lento (control)'], ['normal', 'Normal'], ['rapido', 'Rápido (transición)']],
    three: [['bajo', 'Poco exterior'], ['normal', 'Equilibrado'], ['alto', 'Lluvia de triples']],
    def: [['hombre', 'Individual'], ['zona', 'Zona 2-3'], ['presion', 'Presión a toda pista']],
    inside: [['normal', 'Normal'], ['poste', 'Juego al poste'], ['penetrar', 'Penetraciones']]
  };
})(typeof window !== 'undefined' ? window : globalThis);
