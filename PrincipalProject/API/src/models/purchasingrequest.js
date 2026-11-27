'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class PurchasingRequest extends Model {
    static associate(models) {
      PurchasingRequest.belongsTo(models.User, {
        foreignKey: {
          name: 'UserId',
          allowNull: true
        },
        onDelete: 'CASCADE'
      });

      PurchasingRequest.belongsTo(models.Propertie, {
        foreignKey: 'PropertyId',
        onDelete: 'CASCADE'
      });
    }
  }
  PurchasingRequest.init({
    id:{
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    group_id: DataTypes.STRING,
    timestamp: DataTypes.DATE,
    url: DataTypes.STRING,
    origin: DataTypes.INTEGER,
    operation: DataTypes.STRING,
    status: DataTypes.STRING,
    attempts: DataTypes.INTEGER,
    reason: DataTypes.STRING,
    job_id: DataTypes.STRING,
    UserId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    PropertyId: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'PurchasingRequest',
  });
  return PurchasingRequest;
};