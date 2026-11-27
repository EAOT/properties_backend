'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Auction extends Model {
    static associate(models) {
      //una auction puede tener muchas proposals
      this.hasMany(models.Proposal, {
        foreignKey: 'auction_id',
        sourceKey: 'auction_id',
        as: 'proposals'
      });
    }
  }

  Auction.init({
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    auction_id: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true
    },
    group_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    url: {
      type: DataTypes.STRING,
      allowNull: false
    },
    timestamp: {
      type: DataTypes.DATE,
      allowNull: false
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    operation: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'offer'
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'active' //active, completed, cancelled
    }
  }, {
    sequelize,
    modelName: 'Auction',
  });

  return Auction;
};
