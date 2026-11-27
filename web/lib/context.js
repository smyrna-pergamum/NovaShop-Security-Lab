import {createContext, useContext} from 'react';

/** App-wide values: translations, lab connection, navigation, cart and toasts. */
export const LabContext = createContext(null);
export const useApp = () => useContext(LabContext);

export const findFlag = value => JSON.stringify(value ?? '').match(/FLAG\{[^}"\\]+\}/)?.[0];
