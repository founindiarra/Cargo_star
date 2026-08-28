import React from 'react';

import SupportScreen from '../support';

/**
 * Onglet « Assistance » de la barre du bas.
 *
 * Il ne duplique pas l'écran : il rend celui de `app/support.tsx`, en lui
 * disant qu'il est ici une racine d'onglet — donc sans flèche de retour.
 * La route `/support`, ouverte depuis une fiche colis ou depuis le compte,
 * continue de fonctionner exactement comme avant.
 */
export default function AssistanceTab() {
  return <SupportScreen asTab />;
}
