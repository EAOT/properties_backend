'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Recommendation extends Model {
    static associate(models) {
      Recommendation.belongsTo(models.PurchasingRequest, {
        foreignKey: 'purchasing_request_id',
        onDelete: 'CASCADE'
      });

      Recommendation.belongsTo(models.Propertie, {
        foreignKey: 'property_id',
        onDelete: 'CASCADE'
      });
    }
  }
  Recommendation.init({
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false
    },
    purchasing_request_id: {
      type: DataTypes.UUID,
      allowNull: false
    },
    property_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    distance: {
      type: DataTypes.FLOAT,
      allowNull: false
    },
    rank: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'Recommendation',
  });
  return Recommendation;
};