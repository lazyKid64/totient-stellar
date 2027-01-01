// Stellar Wallets Kit, set up for this site. Loaded on first use and only in
// the browser: lib/wallet.ts is what the rest of the site calls.
//
// Only wallets that can sign for testnet are offered. Each one is imported by
// itself, because the kit's full list also brings the code of hardware wallets
// and WalletConnect, which package.json replaces with an empty package.
import { AlbedoModule, ALBEDO_ID } from "@creit.tech/stellar-wallets-kit/modules/albedo";
import { HanaModule } from "@creit.tech/stellar-wallets-kit/modules/hana";
import { RabetModule } from "@creit.tech/stellar-wallets-kit/modules/rabet";
import { VarialModule } from "@creit.tech/stellar-wallets-kit/modules/varial";
import { XBULL_ID, xBullModule } from "@creit.tech/stellar-wallets-kit/modules/xbull";
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { Networks, type ModuleInterface } from "@creit.tech/stellar-wallets-kit/types";

/** Our pages load images from this site only, so the icons are served here. */
function withOwnIcon(wallet: ModuleInterface): ModuleInterface {
  wallet.productIcon = `/wallets/${wallet.productId}.png`;
  return wallet;
}

StellarWalletsKit.init({
  modules: [new VarialModule(), new xBullModule(), new AlbedoModule(), new RabetModule(), new HanaModule()].map(withOwnIcon),
  network: Networks.TESTNET,
  // The look of the site's own dialogs (.gt-alert).
  theme: {
    background: "#0b0c0d",
    "background-secondary": "#1a1b1e",
    "foreground-strong": "#f2f2f2",
    foreground: "#f2f2f2",
    "foreground-secondary": "#d3d4d8",
    primary: "#f2f2f2",
    "primary-foreground": "#08090a",
    transparent: "rgba(0, 0, 0, 0)",
    lighter: "#1a1b1e",
    light: "#1a1b1e",
    "light-gray": "rgba(255, 255, 255, 0.3)",
    gray: "#a9abb1",
    danger: "#ff8a80",
    border: "rgba(255, 255, 255, 0.14)",
    shadow: "0 24px 60px rgba(0, 0, 0, 0.5)",
    "border-radius": "14px",
    "font-family": "var(--sans)",
  },
});

/** Whether the chosen wallet signs in a window of its own instead of an
 *  extension: Albedo always, xBull when its extension is missing. */
export function signsInWindow(): boolean {
  const id = StellarWalletsKit.selectedModule.productId;
  return id === ALBEDO_ID || (id === XBULL_ID && !("xBullSDK" in window));
}

export { StellarWalletsKit as kit };
