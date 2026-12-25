/** The skill files, in the order the model reads them. Separate from draft.ts because only the Worker's bundler can import Markdown. */
import listen from './skills/1-listen.md';
import company from './skills/2-company.md';
import contact from './skills/3-contact.md';
import personOrMachine from './skills/4-person-or-machine.md';
import ending from './skills/5-ending.md';
import stars from './skills/6-stars.md';
import comment from './skills/7-comment.md';

export const SKILLS = [listen, company, contact, personOrMachine, ending, stars, comment];
