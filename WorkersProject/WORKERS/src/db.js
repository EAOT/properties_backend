/* const { Sequelize } = require('sequelize');

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USERNAME,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        dialect: process.env.DB_DIALECT,
        logging: false
    }
);

const Property = sequelize.define('Propertie', {
    id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: Sequelize.STRING,
    price: Sequelize.FLOAT,
    currency: Sequelize.STRING,
    bedrooms: Sequelize.STRING,
    bathrooms: Sequelize.STRING,
    m2: Sequelize.STRING,
    location: Sequelize.STRING,
    img: Sequelize.STRING,
    url: Sequelize.STRING,
    visits: Sequelize.INTEGER
}, {
    tableName: 'Properties',
    timestamps: true
});

module.exports = { sequelize, Property }; */