# iOS-app (Capacitor)

Deze map maakt van de web-app een echte iOS-app voor de App Store. Bouwen kan alleen op een **Mac met Xcode** en met een **Apple Developer-account**.

## Eenmalig
1. Installeer Node.js en Xcode op je Mac.
2. Kies een vaste bundel-ID en zet die in `capacitor.config.json` bij `appId` (bijvoorbeeld `com.merkzicht.pitchertrainer`). Die kun je na publicatie niet meer wijzigen.
3. In deze map: `npm install`, dan `npx cap add ios`.

## Elke nieuwe versie
1. `npm run sync` (kopieert de web-app en werkt het Xcode-project bij).
2. `npm run open`, kies je team bij Signing & Capabilities en upload via Product > Archive naar App Store Connect / TestFlight.

## Nog te bouwen voor de App Store (zie productplan)
- **Pushmeldingen** (`@capacitor/push-notifications`): bericht bij een nieuwe workout van de coach. Vraagt een APNs-sleutel in je Apple-account.
- **Apple Gezondheid**: slaap, HRV en rusthartslag direct uitlezen met een HealthKit-plug-in in plaats van de Opdracht. Vul in Xcode de HealthKit-capability en de gebruiksreden in.
- **Betalen**: abonnementen via in-app purchase (StoreKit), bijvoorbeeld met RevenueCat. Teamplekken als pakketten. Na betaling vult de server `entitlements` voor het aantal plekken.
- **Offline**: de servicewerker is niet nodig in de app; de bestanden zitten in de app zelf.
