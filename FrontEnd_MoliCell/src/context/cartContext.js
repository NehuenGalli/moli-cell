import { createContext, useContext } from 'react';

/** Función para sumar un producto al carrito desde cualquier tarjeta de la tienda. */
export const AddToCartContext = createContext(null);
export const useAddToCart = () => useContext(AddToCartContext);
