import { massaAr } from './massa/ar';
import { massaBr } from './massa/br';
import { massaCl } from './massa/cl';
import { massaCo } from './massa/co';
import { massaEc } from './massa/ec';
import { massaMx } from './massa/mx';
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

export const brasil: Pais = {
  codigo: 'br',
  nome: 'Brasil',
  biometria: true,
  massa: massaBr,
};

export const argentina: Pais = {
  codigo: 'ar',
  nome: 'Argentina',
  listasDeLocalizacao: 4, // Provincia, Partido, Localidad, Barrio
  biometria: true,
  massa: massaAr,
};

export const colombia: Pais = {
  codigo: 'co',
  nome: 'Colômbia',
  listasDeLocalizacao: 3, // Departamento, Ciudad, Barrio
  biometria: true,
  massa: massaCo,
};

export const chile: Pais = {
  codigo: 'cl',
  nome: 'Chile',
  listasDeLocalizacao: 2, // Región, Comuna
  biometria: true,
  massa: massaCl,
};

export const mexico: Pais = {
  codigo: 'mx',
  nome: 'México',
  listasDeLocalizacao: 2, // Delegación, Colonia (Estado e Ciudad vêm do CP)
  massa: massaMx,
};
