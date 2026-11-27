'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Proposal extends Model {
    static associate(models) {
      //una proposal pertenece a una auction
      this.belongsTo(models.Auction, {
        foreignKey: 'auction_id',
        targetKey: 'auction_id',
        as: 'auction'
      });
    }
  }

  Proposal.init({
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    proposal_id: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true
    },
    auction_id: {
      type: DataTypes.UUID,
      allowNull: false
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
      defaultValue: 'proposal'
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'pending' //pending, accepted, rejected
    }
  }, {
    sequelize,
    modelName: 'Proposal',
  });

  return Proposal;
};
