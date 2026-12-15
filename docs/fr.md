# Société de transport de Lévis

Prochains passages du réseau de bus de Lévis (STLévis), à partir de son horaire public.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Société de transport de Lévis** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Numéro d'arrêt** : le numéro du poteau d'arrêt, plusieurs séparés par des virgules (10 au plus) ;
- **Parcours à garder** (facultatif) : seuls ces numéros de parcours sont affichés ;
- **Délai d'alerte** : le déclencheur _Autobus qui approche_ part quand un bus passe dans ce nombre de minutes ;
- **Intervalle de rafraîchissement** : fréquence de calcul des passages (une minute minimum).

Le bouton **Tester l'horaire** télécharge l'horaire et vérifie que chaque arrêt existe. Aucun compte ni clé d'API : l'intégration passe par le cloud (l'horaire public de STLévis) et vise le réseau de Lévis, au Canada.

## Utilisation

Chaque arrêt devient un appareil avec deux capteurs : les minutes avant le **prochain** passage et le passage **suivant**. Ajoutez-les à vos tableaux de bord et à vos scènes.

**Limites :** STLévis ne publie que l'horaire prévu, pas les positions en temps réel. Les heures sont donc théoriques et les retards ne sont pas affichés. Sans passage prévu dans les 24 heures, les capteurs gardent leur dernière valeur.

## Scènes et tableaux de bord

- **Déclencheur _Autobus qui approche_** : part une fois par bus, quand il passe dans le délai d'alerte. Filtres facultatifs : numéro d'arrêt et parcours. Variables : `stop_code`, `stop_name`, `route`, `headsign`, `minutes`, `departure_time`.
- **Action _Trouver le prochain autobus_** : cherche le prochain bus prévu à un arrêt (le premier configuré par défaut), au besoin sur un parcours. Sorties : `found`, `route`, `headsign`, `minutes`, `departure_time`.
- **Widget _Prochains autobus_** : les cinq prochains passages d'un arrêt, avec un bouton pour recharger l'horaire. Son réglage _Numéro d'arrêt_ est facultatif.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-societe-de-transport-de-levis/issues).
