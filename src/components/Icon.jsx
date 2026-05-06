import React from 'react';

export default function Icon({ name, filled, size, style, className }) {
  return (
    <span
      className={`material-symbols-outlined${filled ? ' filled' : ''}${className ? ' ' + className : ''}`}
      style={{ fontSize: size || 22, ...style }}
    >
      {name}
    </span>
  );
}
