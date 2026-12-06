// Interrail reference data. Reservation fees are per person, 2nd class, as published by
// Interrail (interrail.eu "reservation fees" pages, checked Dec 2026). They are indicative and change;
// always confirm when booking.
window.RAIL = {
  checked: 'Dec 2026',
  links: {
    reservations: 'https://www.interrail.eu/en/book-reservations',
    planner: 'https://www.interrail.eu/en/plan-your-trip/journey-planner',
    passes: 'https://www.interrail.eu/en/interrail-passes/global-pass',
    seat61: 'https://www.seat61.com/interrail-and-eurail-reservations.htm',
  },
  // country -> main operator, where to book pass-holder reservations, train types
  countries: {
    'Austria': { op: 'ÖBB', url: 'https://shop.oebbtickets.at/en/', types: [
      ['Railjet / IC / EC', 'optional', '€3'], ['Nightjet sleeper', 'required', 'varies (from ~€30, estimate)'],
      ['Westbahn', 'optional', '€1.90–4.90'], ['RegioJet (to Prague/Budapest)', 'required', '€1.30–2.80', 'https://regiojet.com'],
      ['Railjet to Italy (Brenner)', 'required', '€10 incl. supplement'], ['Regional trains', 'none', '€0']] },
    'Belgium': { op: 'SNCB', url: 'https://www.b-europe.com/EN', types: [
      ['Domestic IC / regional', 'none', '€0'], ['Brussels Airport trains', 'required', '€6.40 Diabolo supplement'],
      ['Eurostar to London', 'required', '€35', 'https://www.eurostar.com'], ['Eurostar to Paris', 'required', '€27', 'https://www.eurostar.com'],
      ['Eurostar to Amsterdam', 'required', '€22', 'https://www.eurostar.com'], ['ICE to Germany', 'optional', '€5.50', 'https://int.bahn.de/en']] },
    'Croatia': { op: 'HŽPP', url: 'https://www.hzpp.hr/en', types: [
      ['ICN / IC domestic', 'required', '€1–3.60'], ['EC to Ljubljana/Vienna/Munich', 'optional', '€3', 'https://shop.oebbtickets.at/en/'],
      ['IC Zagreb–Budapest', 'required', '€3', 'https://jegy.mav.hu/'], ['Regional trains', 'none', '€0']] },
    'Czechia': { op: 'České dráhy (ČD)', url: 'https://www.cd.cz/en/', types: [
      ['EC / IC / Railjet', 'optional', '€3'], ['SuperCity (SC)', 'required', '€2.90'],
      ['RegioJet', 'required', '€1.30–2.80', 'https://regiojet.com'], ['Leo Express', 'required', '€0 (free, still book)', 'https://www.leoexpress.com/en'],
      ['EC to Kraków/Warsaw', 'required', '€3'], ['Regional trains', 'none', '€0']] },
    'Denmark': { op: 'DSB', url: 'https://www.dsb.dk/en/', types: [
      ['InterCity / IC Lyn', 'recommended', '€4'], ['ICE / Railjet to Hamburg/Berlin', 'recommended', '€3–4 (required 26 Jun–31 Aug)'],
      ['Øresund trains', 'none', '€0'], ['Regional / S-tog', 'none', '€0']] },
    'Finland': { op: 'VR', url: 'https://www.vr.fi/en', types: [
      ['Pendolino / InterCity', 'required', 'from €3'], ['Regional trains', 'none', '€0']] },
    'France': { op: 'SNCF', url: 'https://www.sncf-connect.com/en-en/', types: [
      ['TGV INOUI', 'required', '€10–20 (limited pass quota)'], ['OUIGO high-speed', 'required', '€10–20'],
      ['Intercités (long distance)', 'required', '€10–20'], ['Intercités (other)', 'recommended', '€1.60'],
      ['TGV Lyria to Switzerland', 'required', '€25'], ['TGV to Italy (Turin/Milan)', 'required', '€31'],
      ['TGV/ICE to Germany', 'required', '€19'], ['TGV to Barcelona', 'required', '€35'],
      ['Eurostar to London', 'required', '€35', 'https://www.eurostar.com'], ['Eurostar to Brussels', 'required', '€27', 'https://www.eurostar.com'],
      ['Eurostar to Amsterdam', 'required', '€32', 'https://www.eurostar.com'], ['TER regional', 'none', '€0']] },
    'Germany': { op: 'Deutsche Bahn (DB)', url: 'https://int.bahn.de/en', types: [
      ['ICE / IC / EC', 'optional', '€5.50'], ['ICE to Amsterdam/Brussels', 'recommended', '€5.50'],
      ['EC to Poland', 'required', '€5.50'], ['EC Express to Zurich/Milan', 'required', '€17'],
      ['ICE/TGV to France', 'required', '€19'], ['Regional (RE/RB/S-Bahn)', 'none', '€0']] },
    'Great Britain': { op: 'National Rail', url: 'https://www.nationalrail.co.uk', types: [
      ['Long-distance trains', 'recommended', '€0 (free)'], ['Eurostar to Paris/Brussels', 'required', '€35', 'https://www.eurostar.com'],
      ['Eurostar to Amsterdam', 'required', '€35', 'https://www.eurostar.com'], ['Local trains', 'none', '€0']] },
    'Greece': { op: 'Hellenic Train', url: 'https://www.hellenictrain.gr/en', types: [
      ['InterCity', 'required', '€0 (free, still book)'], ['Regional trains', 'none', '€0']] },
    'Hungary': { op: 'MÁV', url: 'https://jegy.mav.hu/', types: [
      ['InterCity (IC)', 'required', '€1.70–2.60'], ['Railjet / EC international', 'optional', '€3'],
      ['IC to Zagreb/Ljubljana', 'required', '€3'], ['Fast & regional trains', 'none', '€0']] },
    'Ireland': { op: 'Irish Rail', url: 'https://www.irishrail.ie', types: [
      ['InterCity', 'optional', '€0–2.50'], ['Enterprise Dublin–Belfast', 'recommended', '€0']] },
    'Italy': { op: 'Trenitalia', url: 'https://www.trenitalia.com/en.html', types: [
      ['Frecciarossa / Frecciargento', 'required', '€13'], ['Frecciabianca', 'required', '€10'],
      ['InterCity (IC)', 'required', '€3'], ['Italo', 'notcovered', 'Pass not valid, buy a normal ticket', 'https://www.italotreno.com/en'],
      ['EC to Switzerland', 'required', '€13–17'], ['Regionale / Regionale Veloce', 'none', '€0']] },
    'Netherlands': { op: 'NS', url: 'https://www.nsinternational.com/en', types: [
      ['Intercity / Sprinter', 'none', '€0'], ['Intercity Direct (Schiphol–Rotterdam)', 'required', '€3 supplement'],
      ['ICE to Germany', 'recommended', '€5.50'], ['Eurostar to Paris/Brussels/London', 'required', '€22–35', 'https://www.eurostar.com']] },
    'Norway': { op: 'Vy', url: 'https://www.vy.no/en', types: [
      ['Long-distance (Regiontog)', 'recommended', '€4.30–6'], ['Flåm Railway', 'recommended', 'pass gives 30% off (not free)', 'https://www.norwaysbest.com'],
      ['Local trains', 'none', '€0']] },
    'Poland': { op: 'PKP Intercity', url: 'https://www.intercity.pl/en/', types: [
      ['EIP (Pendolino)', 'required', '€10'], ['EIC / IC / TLK', 'recommended', '€0.70'],
      ['EC international', 'required', '€3–5.50'], ['Regional trains', 'none', '€0']] },
    'Portugal': { op: 'CP', url: 'https://www.cp.pt/passageiros/en', types: [
      ['Alfa Pendular / Intercidades', 'required', '€5 (stations only)'], ['Regional / urban', 'none', '€0']] },
    'Romania': { op: 'CFR Călători', url: 'https://bilete.cfrcalatori.ro/en-GB', types: [
      ['InterRegio / InterCity', 'required', '€1.20'], ['Regio', 'none', '€0']] },
    'Slovakia': { op: 'ZSSK', url: 'https://www.zssk.sk/en/', types: [
      ['IC / EC', 'required', '€5–10'], ['RegioJet', 'required', '€1.30–2.80', 'https://regiojet.com'],
      ['Regional / R / REX (2nd class)', 'none', '€0']] },
    'Slovenia': { op: 'Slovenske železnice', url: 'https://potniski.sz.si/en/', types: [
      ['InterCity / Pendolino', 'recommended', '€2–4'], ['EC / IC international', 'optional', '€3'],
      ['Regional trains', 'none', '€0']] },
    'Spain': { op: 'Renfe', url: 'https://www.renfe.com/es/en', types: [
      ['AVE', 'required', '€10'], ['Alvia / Euromed / Intercity', 'required', '€6.50'],
      ['Avant / Media Distancia', 'required', '€4'], ['iryo', 'required', '€10', 'https://iryo.eu/en'],
      ['Ouigo España', 'notcovered', 'Pass not valid, buy a normal ticket', 'https://www.ouigo.com/es/en'],
      ['AVE to France', 'required', '€25'], ['Cercanías / Rodalies', 'none', '€0']] },
    'Sweden': { op: 'SJ', url: 'https://www.sj.se/en', types: [
      ['SJ high-speed (X2000)', 'required', '€6.50'], ['SJ InterCity', 'optional', '€3.50'],
      ['Snälltåget', 'required', '€4.50', 'https://www.snalltaget.se/en'], ['Regional trains', 'optional', '€3.50']] },
    'Switzerland': { op: 'SBB', url: 'https://www.sbb.ch/en', types: [
      ['InterCity / IR / regional', 'none', '€0'], ['EC to Italy', 'required', '€13–17'],
      ['TGV Lyria to France', 'required', '€25'], ['Glacier Express', 'required', '€37–53'],
      ['Bernina Express', 'required', '€30–39'], ['GoldenPass', 'optional', '€4.40–24.40'],
      ['Mountain railways', 'notcovered', 'Usually only a discount with the pass']] },
  },
};
