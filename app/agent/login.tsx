import { Redirect } from 'expo-router';
import React from 'react';

/**
 * L'écran de connexion agent vit désormais dans le groupe d'authentification
 * (`/(auth)/agent`), hors du dashboard protégé : le garde de `app/agent/_layout`
 * y redirige, et une page de connexion placée à l'intérieur de la zone gardée
 * provoquerait une boucle de redirection.
 */
export default function AgentLoginRedirect() {
  return <Redirect href="/(auth)/agent" />;
}
