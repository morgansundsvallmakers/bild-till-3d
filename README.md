# bild-till-3d
Omvandla fotografier och skannade bilder till måttriktiga 2D-konturer och enkla 3D-modeller direkt i webbläsaren

## Intensitetsfönster

I konturstegets histogram kan du välja ett enkelt tröskelvärde eller upp till 16 intensitetsfönster. Lägg till och ta bort fönster, välj ett färgmarkerat fönster och justera dess gränser med reglagen eller direkt i histogrammet. Alla markerade intervall analyseras samtidigt. Överlappande fönster förenas före kontursökningen, medan separata intervall behåller sina egna subpixelinterpolerade gränser. Precis som tidigare krävs en bildpunkt inom intervallet för att skapa en kontur: ett snabbt gråskalesprång över ett helt intervall skapar inte en konstgjord kontur.

Aktivera **Välj flera konturer** och markera önskade delar för att exportera dem tillsammans. Segmenteringen kombinerar intensitetsintervall, inte färger eller 3D-volymer.

## Flera konturer

I kontursteget kan du slå på **Välj flera konturer** och markera delar i bilden eller i konturlistan. Alla valda delar behåller sina relativa lägen, sina hål och en gemensam kalibrering och tjocklek. STL, SVG och GLB exporterar hela urvalet i en fil; delarna extruderas var för sig, utan boolska operationer. I SVG-import ska de valda fyllda formerna därför inte överlappa. GLB-texturen utgår från samma originalbild för alla delar.

När segmenteringen eller minsta detalj ändras beräknas konturerna på nytt och urvalet återgår till den största konturen. Bildanalysen visar som tidigare högst 30 konturer.

## Utveckling

- `npm ci` – installera beroenden
- `npm run dev` – starta utvecklingsservern
- `npm test` – kör automatiska tester
- `npm run build` – skapa produktionsbygget

Koden är uppdelad i React-komponenter (`src/components`), tillstånd och arbetsflöden (`src/hooks`), bildanalys (`src/workers`) och gemensamma funktioner för geometri, textur och export (`src/utils`). Bildanalysen körs lokalt i en web worker.
