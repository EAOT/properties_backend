'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Auctions', {
      id: {
        allowNull: false,
        primaryKey: true,
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4
      },
      auction_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true
      },
      group_id: {
        type: Sequelize.INTEGER,
        allowNull: false
      },
      url: {
        type: Sequelize.STRING,
        allowNull: false
      },
      timestamp: {
        type: Sequelize.DATE,
        allowNull: false
      },
      quantity: {
        type: Sequelize.INTEGER,
        allowNull: false
      },
      operation: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'offer'
      },
      status: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'active'
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    await queryInterface.addIndex('Auctions', ['auction_id']);
    await queryInterface.addIndex('Auctions', ['group_id']);
    await queryInterface.addIndex('Auctions', ['status']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('Auctions');
  }
};
