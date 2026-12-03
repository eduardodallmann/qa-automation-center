import { massaEc } from './massa/ec';
import { massaPe } from './massa/pe';
import type { Pais } from './pais';

export const equador: Pais = {
  codigo: 'ec',
  nome: 'Equador',
  listasDeLocalizacao: 3, // Provincia, Cantón, Parroquia
  massa: massaEc,
};

export const peru: Pais = {
  codigo: 'pe',
  nome: 'Peru',
  listasDeLocalizacao: 4, // Región, Departamento, Provincia, Distrito
  documentoNoUpload: 'DNI Electrónico con chip adelante',
  massa: massaPe,
};
