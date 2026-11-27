'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Proposals', {
      id: {
        allowNull: false,
        primaryKey: true,
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4
      },
      proposal_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true
      },
      auction_id: {
        type: Sequelize.UUID,
        allowNull: false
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
        defaultValue: 'proposal'
      },
      status: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'pending'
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

    await queryInterface.addIndex('Proposals', ['proposal_id']);
    await queryInterface.addIndex('Proposals', ['auction_id']);
    await queryInterface.addIndex('Proposals', ['group_id']);
    await queryInterface.addIndex('Proposals', ['status']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('Proposals');
  }
};
