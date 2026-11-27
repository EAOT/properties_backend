'use strict';
const {Model} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Propertie extends Model {
  }
  Propertie.init({
    name: {
      type:DataTypes.STRING,
      allowNull: false,
      validate: {notEmpty: true}
    },
    visits: {
      type:DataTypes.INTEGER
    },
    price: {
      allowNull: false,
      type:DataTypes.FLOAT
    },
    currency: {
      allowNull: false,
      type:DataTypes.STRING
    },
    bedrooms: {
      allowNull: false,
      type:DataTypes.STRING
    },
    bathrooms: {
      allowNull: false,
      type:DataTypes.STRING
    },
    m2: {
      allowNull: false,
      type:DataTypes.STRING
    },
    location: {
      allowNull: false,
      type:DataTypes.STRING
    },
    img: {
      allowNull: false,
      type:DataTypes.STRING
    },
    url: {
      allowNull: false,
      type:DataTypes.STRING
    },
    is_project: {
      allowNull: false,
      type:DataTypes.BOOLEAN
    },
    timestamp: {
      allowNull: false,
      type:DataTypes.DATE
    },
  }, {
    sequelize,
    modelName: 'Propertie',
  });
  return Propertie;
};