/**
 * @file demoPlayers.ts
 * @description Standard roster of professional and amateur pool players for quick demo tournaments.
 */

import type { Player } from '../../types/bracket';

/** Default pool players for instant demo / quick seeding */
export const DEFAULT_DEMO_PLAYERS: Player[] = [
  { id: 'p1', name: 'Shane Van Boening', nickname: 'The South Dakota Kid', fargoRate: 812, skillLevel: 7 },
  { id: 'p2', name: 'Joshua Filler', nickname: 'The Killer', fargoRate: 835, skillLevel: 7 },
  { id: 'p3', name: 'Fednor Gorst', nickname: 'Ghost', fargoRate: 828, skillLevel: 7 },
  { id: 'p4', name: 'Jayson Shaw', nickname: 'Eagle Eye', fargoRate: 810, skillLevel: 7 },
  { id: 'p5', name: 'Albin Ouschan', nickname: 'The Magician', fargoRate: 795, skillLevel: 7 },
  { id: 'p6', name: 'Ko Pin Yi', nickname: 'Prince of Pool', fargoRate: 805, skillLevel: 7 },
  { id: 'p7', name: 'Eklent Kaci', nickname: 'The Albanian Prodigy', fargoRate: 792, skillLevel: 7 },
  { id: 'p8', name: 'Skyler Woodward', nickname: 'Sky', fargoRate: 785, skillLevel: 7 },
  { id: 'p9', name: 'Aloysius Yapp', nickname: 'The Singapore Sensation', fargoRate: 780, skillLevel: 7 },
  { id: 'p10', name: 'Mario He', nickname: 'Super Mario', fargoRate: 775, skillLevel: 6 },
  { id: 'p11', name: 'David Alcaide', nickname: 'The Bull', fargoRate: 770, skillLevel: 6 },
  { id: 'p12', name: 'Naoyuki Oi', nickname: 'The Entertainer', fargoRate: 765, skillLevel: 6 },
  { id: 'p13', name: 'Francisco Sanchez Ruiz', nickname: 'Ferrari', fargoRate: 820, skillLevel: 7 },
  { id: 'p14', name: 'Carlo Biado', nickname: 'The Black Tiger', fargoRate: 798, skillLevel: 7 },
  { id: 'p15', name: 'Niels Feijen', nickname: 'The Terminator', fargoRate: 788, skillLevel: 7 },
  { id: 'p16', name: 'Tyler Styer', nickname: 'The Specialist', fargoRate: 760, skillLevel: 6 },
  { id: 'p17', name: 'Alex Pagulayan', nickname: 'The Lion', fargoRate: 780, skillLevel: 7 },
  { id: 'p18', name: 'Darren Appleton', nickname: 'Dynamite', fargoRate: 776, skillLevel: 7 },
  { id: 'p19', name: 'Mika Immonen', nickname: 'The Iceman', fargoRate: 772, skillLevel: 7 },
  { id: 'p20', name: 'Earl Strickland', nickname: 'The Pearl', fargoRate: 768, skillLevel: 7 },
  { id: 'p21', name: 'Ralf Souquet', nickname: 'The Kaiser', fargoRate: 770, skillLevel: 7 },
  { id: 'p22', name: 'Thorsten Hohmann', nickname: 'The Hitman', fargoRate: 765, skillLevel: 7 },
  { id: 'p23', name: 'Dennis Orcollo', nickname: 'Robocop', fargoRate: 800, skillLevel: 7 },
  { id: 'p24', name: 'John Schmidt', nickname: 'Mr. 400', fargoRate: 755, skillLevel: 6 },
  { id: 'p25', name: 'Corey Deuel', nickname: 'Cash Money', fargoRate: 762, skillLevel: 6 },
  { id: 'p26', name: 'Chris Melling', nickname: 'The Magician', fargoRate: 778, skillLevel: 7 },
  { id: 'p27', name: 'Wiktor Zielinski', nickname: 'The Matrix', fargoRate: 790, skillLevel: 7 },
  { id: 'p28', name: 'Max Lechner', nickname: 'Mad Max', fargoRate: 782, skillLevel: 7 },
  { id: 'p29', name: 'Moritz Neuhausen', nickname: 'The Prodigy', fargoRate: 758, skillLevel: 6 },
  { id: 'p30', name: 'Bernie Regalario', nickname: 'The Phenom', fargoRate: 764, skillLevel: 6 },
  { id: 'p31', name: 'Jonas Souto', nickname: 'The Matador', fargoRate: 750, skillLevel: 6 },
  { id: 'p32', name: 'Oliver Szolnoki', nickname: 'The Hungarian Flash', fargoRate: 772, skillLevel: 7 },
];

/** Standard 30-player roster reflecting venue defaults */
export const DEFAULT_30_DEMO_PLAYERS: Player[] = DEFAULT_DEMO_PLAYERS.slice(0, 30);
